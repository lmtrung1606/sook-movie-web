import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEAD_TIME_SEC,
  isVideoFramePlayable,
  selectCueForPlayback,
  computeRemainingPlaybackRate,
  selectUpcomingPreloadCues,
  partitionTranslationCandidates,
} from '../src/utils/dubbingSchedulerCore.js';

const SAMPLE_MOVIE_CUES = [
  { index: 1, start: 10.0, end: 13.0, text: 'Câu thoại mở đầu thứ nhất.' },
  { index: 2, start: 12.3, end: 15.0, text: 'Câu thoại thứ hai gối đầu lên câu một.' },
  { index: 3, start: 120.0, end: 124.2, text: 'Chúng ta phải rời khỏi nơi nguy hiểm này ngay lập tức!' },
  { index: 4, start: 5100.0, end: 5103.4, text: 'Khúc phút thứ 85: Cuối cùng bạn cũng đã tìm thấy kho báu!' },
  { index: 5, start: 5104.0, end: 5106.8, text: 'Hãy cẩn thận cạm bẫy phía trước.' },
  { index: 6, start: 5108.0, end: 5111.0, text: 'Tôi đã chuẩn bị sẵn sàng rồi.' },
];

describe('Smooth AI Seek & Zero-Drop Scheduler Core (REQ-DUB-012..015)', () => {
  it('[REQ-DUB-012] blocks audio playback while HLS video is buffering (readyState < 3 or waiting) at unbuffered seek target, then fires immediately when frame is playable', () => {
    // Người dùng tua từ 02:00 vọt tới 85:00 (5100.2s) khi khúc 85:00 chưa load hình (readyState = 1 HAVE_METADATA, isBuffering = true)
    assert.equal(
      isVideoFramePlayable({
        paused: false,
        ended: false,
        seeking: false,
        isBuffering: true,
        readyState: 1,
      }),
      false,
      'Must NOT speak while HLS segment is still buffering (readyState=1)'
    );

    // Trong lúc chờ hình (5100.2s), hệ thống vẫn tìm đúng danh sách câu ở phút 85:00 để preload sẵn MP3 vào RAM
    const preloadList = selectUpcomingPreloadCues(SAMPLE_MOVIE_CUES, 5100.2, {
      offset: 0,
      horizonSec: 32,
      maxCount: 10,
    });
    assert.equal(preloadList.length, 3);
    assert.equal(preloadList[0].index, 4);
    assert.equal(preloadList[1].index, 5);

    // Đúng khoảnh khắc HLS nạp xong phân đoạn .ts (readyState = 4, isBuffering = false) -> cho phép đọc ngay câu #4!
    assert.equal(
      isVideoFramePlayable({
        paused: false,
        ended: false,
        seeking: false,
        isBuffering: false,
        readyState: 4,
      }),
      true
    );

    const pick = selectCueForPlayback(SAMPLE_MOVIE_CUES, 5100.2, {
      offset: 0,
      lastSpokenCueIndex: -1,
      isSpeaking: false,
      justSeeked: true,
    });
    assert.equal(pick.cue?.index, 4);
    assert.equal(pick.nextCue?.index, 5);
  });

  it('[REQ-DUB-013] aborts stale preload requests via AbortController when user scrubs across multiple timestamps', async () => {
    let seekEpoch = 0;
    const abortControllers = new Map();
    const abortedLabels = [];

    const startSimulatedPreload = (label) => {
      const ctrl = new AbortController();
      ctrl.signal.addEventListener('abort', () => abortedLabels.push(label));
      abortControllers.set(label, ctrl);
      return seekEpoch;
    };

    const onSeeking = () => {
      seekEpoch += 1;
      for (const ctrl of abortControllers.values()) {
        ctrl.abort();
      }
      abortControllers.clear();
    };

    // Đang preload ở phút 02:00
    const epochAt2m = startSimulatedPreload('cue-at-02m-1');
    startSimulatedPreload('cue-at-02m-2');

    // Người dùng kéo thanh tua qua 30:00 rồi thả ở 85:00
    onSeeking();
    const epochAt30m = startSimulatedPreload('cue-at-30m-1');
    onSeeking();
    const epochAt85m = startSimulatedPreload('cue-at-85m-1');

    assert.notEqual(epochAt2m, epochAt85m);
    assert.notEqual(epochAt30m, epochAt85m);
    assert.deepEqual(abortedLabels, ['cue-at-02m-1', 'cue-at-02m-2', 'cue-at-30m-1']);
    assert.equal(abortControllers.size, 1);
    assert.equal(abortControllers.has('cue-at-85m-1'), true);
  });

  it('[REQ-DUB-014] splits English subtitle cues into a 4-cue fast micro-batch and a 60-cue background batch on seek', () => {
    const englishCues = Array.from({ length: 80 }, (_, idx) => ({
      index: idx + 1,
      start: 3000 + idx * 4, // Mỗi câu cách nhau 4 giây từ giây 3000
      end: 3000 + idx * 4 + 3,
      text: `English line ${idx + 1}`,
      viText: '',
    }));

    const { fastBatch, backgroundBatch } = partitionTranslationCandidates(englishCues, 3000);
    assert.equal(fastBatch.length, 4, 'Fast micro-batch must contain max 4 immediate cues for sub-250ms seek start');
    assert.equal(fastBatch[0].index, 1);
    assert.equal(fastBatch[3].index, 4);
    assert.equal(backgroundBatch.length, 60, 'Background batch must queue up to 60 upcoming cues');
    assert.equal(backgroundBatch[0].index, 5);
  });

  it('[REQ-DUB-015] selects overlapping second cue without getting stuck on already-spoken first cue, and withholds LEAD_TIME_SEC while speaking', () => {
    // Câu 1 (10.0 -> 13.0) đã được đọc (lastSpokenCueIndex = 1). Tại giây 12.4, câu 1 vẫn chưa hết mốc end nhưng câu 2 (12.3 -> 15.0) đã bắt đầu!
    const pickOverlap = selectCueForPlayback(SAMPLE_MOVIE_CUES, 12.4, {
      offset: 0,
      lastSpokenCueIndex: 1,
      isSpeaking: false,
      justSeeked: false,
    });
    assert.equal(
      pickOverlap.cue?.index,
      2,
      'Must immediately pick overlapping Cue #2 instead of getting stuck on Cue #1'
    );

    // Kiểm chứng LEAD_TIME_SEC: Ở giây (5100 - 0.15s = 5099.85s), nếu loa đang BẬN đọc câu trước (isSpeaking=true) thì CHƯA cướp lời sớm!
    const whileBusy = selectCueForPlayback(SAMPLE_MOVIE_CUES, 5100.0 - LEAD_TIME_SEC + 0.05, {
      offset: 0,
      lastSpokenCueIndex: 3,
      isSpeaking: true,
      justSeeked: false,
    });
    assert.equal(whileBusy.cue, null, 'Must NOT trigger early by LEAD_TIME_SEC while previous sentence is still speaking');

    // Nhưng nếu loa đang RẢNH (isSpeaking=false) thì kích hoạt bù sớm LEAD_TIME_SEC để triệt tiêu khoảng lặng đầu MP3!
    const whileIdle = selectCueForPlayback(SAMPLE_MOVIE_CUES, 5100.0 - LEAD_TIME_SEC + 0.05, {
      offset: 0,
      lastSpokenCueIndex: 3,
      isSpeaking: false,
      justSeeked: false,
    });
    assert.equal(whileIdle.cue?.index, 4);
  });

  it('[REQ-DUB-015] skips dying <0.55s tail of a long cue right after seeking, and scales playbackRate when seeking into middle of a cue', () => {
    // Câu #3 kéo dài 120.0 -> 124.2 (4.2s). Nếu người dùng bấm tua rơi vào 123.9s (chỉ còn 0.3s cuối câu) -> phải bỏ qua đuôi thừa!
    const tailSeek = selectCueForPlayback(SAMPLE_MOVIE_CUES, 123.9, {
      offset: 0,
      lastSpokenCueIndex: -1,
      isSpeaking: false,
      justSeeked: true,
    });
    assert.equal(tailSeek.cue, null);
    assert.equal(tailSeek.skippedTailCueIndex, 3);

    // Ngược lại nếu tua vào giữa câu #3 tại 122.2s (còn 2.0s trên màn hình) -> đọc ngay và tăng tốc độ đọc cao hơn so với đọc từ 120.0s!
    const midSeek = selectCueForPlayback(SAMPLE_MOVIE_CUES, 122.2, {
      offset: 0,
      lastSpokenCueIndex: -1,
      isSpeaking: false,
      justSeeked: true,
    });
    assert.equal(midSeek.cue?.index, 3);

    const rateAtStart = computeRemainingPlaybackRate({
      cue: SAMPLE_MOVIE_CUES[2],
      nextCue: null,
      cleanText: SAMPLE_MOVIE_CUES[2].text,
      currentTime: 120.0,
      offset: 0,
    });
    const rateMidCue = computeRemainingPlaybackRate({
      cue: SAMPLE_MOVIE_CUES[2],
      nextCue: null,
      cleanText: SAMPLE_MOVIE_CUES[2].text,
      currentTime: 122.4,
      offset: 0,
    });
    assert.ok(
      rateMidCue > rateAtStart,
      `Mid-cue playbackRate (${rateMidCue}) should speed up vs start rate (${rateAtStart}) to finish on beat`
    );
  });
});
