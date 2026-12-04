/**
 * Bộ xử lý Đa Giọng Đọc Lai 3 Tầng (Multi-Voice Hybrid Audio Processor)
 * - Tầng 1: Giọng phòng thu Google Cloud WaveNet (khi Backend trả X-Voice-Engine: google-wavenet)
 * - Tầng 2: Giọng AI Neural bản địa trên trình duyệt (Microsoft NamMinh / HoaiMy trên Edge / Win11)
 * - Tầng 3: Web Audio API DSP Voice Shaper (BiquadFilter Formant EQ + Pitch-Rate) cho mọi trình duyệt 0đ
 * Refs: REQ-MVD-003, REQ-MVD-004
 */

const shaperMap = new WeakMap();

const MALE_VOICE_KEYWORDS = ['namminh', 'nam minh', 'male', 'nam', 'an ', 'minh', 'hùng', 'hung'];
const FEMALE_VOICE_KEYWORDS = ['hoaimy', 'hoai my', 'female', 'nữ', 'nu', 'linh', 'my', 'lan'];

/**
 * Tìm giọng đọc Tiếng Việt bản địa (ưu tiên Neural / Natural như Microsoft NamMinh & HoaiMy)
 * @param {'male' | 'female'} targetGender
 * @returns {{ voice: SpeechSynthesisVoice | null, isDistinctGender: boolean, isNeural: boolean }}
 */
export const findBestNativeViVoice = (targetGender = 'female') => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: null, isDistinctGender: false, isNeural: false };
  }

  try {
    const voices = window.speechSynthesis.getVoices?.() || [];
    const viVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith('vi'));
    if (viVoices.length === 0) {
      return { voice: null, isDistinctGender: false, isNeural: false };
    }

    const keywords = targetGender === 'male' ? MALE_VOICE_KEYWORDS : FEMALE_VOICE_KEYWORDS;

    // Ưu tiên 1: Giọng Neural / Online Natural khớp đúng giới tính (VD: Microsoft NamMinh / HoaiMy)
    const neuralGenderMatch = viVoices.find((v) => {
      const name = (v.name || '').toLowerCase();
      const isNeural = name.includes('natural') || name.includes('neural') || name.includes('online');
      return isNeural && keywords.some((kw) => name.includes(kw));
    });
    if (neuralGenderMatch) {
      return { voice: neuralGenderMatch, isDistinctGender: true, isNeural: true };
    }

    // Ưu tiên 2: Giọng Tiếng Việt bất kỳ khớp tên giới tính (VD: Microsoft An trên Windows)
    const genderMatch = viVoices.find((v) => {
      const name = (v.name || '').toLowerCase();
      return keywords.some((kw) => name.includes(kw));
    });
    if (genderMatch) {
      const name = (genderMatch.name || '').toLowerCase();
      const isNeural = name.includes('natural') || name.includes('neural');
      return { voice: genderMatch, isDistinctGender: true, isNeural };
    }

    return { voice: viVoices[0], isDistinctGender: false, isNeural: false };
  } catch {
    return { voice: null, isDistinctGender: false, isNeural: false };
  }
};

/**
 * Khởi tạo mạch lọc âm sắc Web Audio API (Lazy singleton trên mỗi thẻ HTMLAudioElement)
 */
export const getOrCreateVoiceShaper = (audioElement) => {
  if (!audioElement || typeof window === 'undefined') return null;
  if (shaperMap.has(audioElement)) {
    const existing = shaperMap.get(audioElement);
    if (existing?.ctx?.state === 'suspended') {
      existing.ctx.resume().catch(() => {});
    }
    return existing;
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(audioElement);

    // Bộ lọc âm trầm ngực (Chest Resonance) cho giọng Nam
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 190;
    lowShelf.gain.value = 0;

    // Bộ lọc ấm trung trầm (Warmth Body)
    const midWarmth = ctx.createBiquadFilter();
    midWarmth.type = 'peaking';
    midWarmth.frequency.value = 380;
    midWarmth.Q.value = 1.0;
    midWarmth.gain.value = 0;

    // Bộ lọc Formant tần số cao (giảm độ chói giọng Nữ khi giả lập Nam, hoặc làm trong trẻo giọng Nữ)
    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.value = 2400;
    highShelf.gain.value = 0;

    const gainNode = ctx.createGain();
    gainNode.gain.value = 1.0;

    source.connect(lowShelf);
    lowShelf.connect(midWarmth);
    midWarmth.connect(highShelf);
    highShelf.connect(gainNode);
    gainNode.connect(ctx.destination);

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const shaper = { ctx, lowShelf, midWarmth, highShelf, gainNode };
    shaperMap.set(audioElement, shaper);
    return shaper;
  } catch {
    return null;
  }
};

const setPreservesPitch = (audioElement, preserve) => {
  if (!audioElement) return;
  try {
    if ('preservesPitch' in audioElement) audioElement.preservesPitch = preserve;
    if ('mozPreservesPitch' in audioElement) audioElement.mozPreservesPitch = preserve;
    if ('webkitPreservesPitch' in audioElement) audioElement.webkitPreservesPitch = preserve;
  } catch {}
};

/**
 * Áp dụng cấu hình âm sắc Nam / Nữ lên thẻ Audio phát file TTS MP3
 */
export const applyVoiceProfileToAudio = (
  audioElement,
  {
    targetGender = 'female',
    basePlaybackRate = 1.15,
    availableSec = 2.5,
    estimatedReadSec = 1.4,
    engine = 'standard-dsp',
  } = {}
) => {
  if (!audioElement) return;

  const shaper = getOrCreateVoiceShaper(audioElement);

  // Nếu Backend đã tổng hợp sẵn bằng giọng phòng thu Google WaveNet Nam/Nữ thật -> giữ EQ phẳng nguyên bản
  if (engine === 'google-wavenet') {
    setPreservesPitch(audioElement, true);
    audioElement.playbackRate = basePlaybackRate;
    if (shaper) {
      shaper.lowShelf.gain.value = 0;
      shaper.midWarmth.gain.value = 0;
      shaper.highShelf.gain.value = 0;
      shaper.gainNode.gain.value = 1.0;
    }
    return;
  }

  // Khi dùng luồng MP3 tiêu chuẩn (standard-dsp): biến đổi âm sắc theo giới tính mục tiêu
  if (targetGender === 'male') {
    const canLowerPitchWithoutLag = estimatedReadSec / Math.max(1, availableSec) <= 0.88;
    if (canLowerPitchWithoutLag) {
      // Hạ nhẹ cao độ ~2.2 bán âm bằng cách tắt preservesPitch ở tốc độ 0.89x kết hợp EQ trầm ấm
      setPreservesPitch(audioElement, false);
      audioElement.playbackRate = 0.89;
    } else {
      // Câu thoại dài/nhanh -> giữ tốc độ đọc kịp hình và dùng Formant EQ sâu để tạo độ trầm Nam tính
      setPreservesPitch(audioElement, true);
      audioElement.playbackRate = basePlaybackRate;
    }

    if (shaper) {
      shaper.lowShelf.gain.value = 6.5;
      shaper.midWarmth.gain.value = 3.2;
      shaper.highShelf.gain.value = -4.8;
      shaper.gainNode.gain.value = 1.16;
    }
  } else {
    // Giọng Nữ trong trẻo, tự nhiên
    setPreservesPitch(audioElement, true);
    audioElement.playbackRate = basePlaybackRate;
    if (shaper) {
      shaper.lowShelf.gain.value = 0;
      shaper.midWarmth.gain.value = 0;
      shaper.highShelf.gain.value = 1.2;
      shaper.gainNode.gain.value = 1.0;
    }
  }
};
