# Technical Design: Video Player Seeking Shortcut Fix

## Affected Components
- `frontend/src/components/VideoPlayer.jsx`

## Solution Details
Trong `useEffect` của `VideoPlayer.jsx`, thêm sự kiện `keydown` toàn cục trên `window`.

```javascript
useEffect(() => {
  const handleKeyDown = (e) => {
    // 1. Kiểm tra xem người dùng có đang gõ văn bản hay không
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable)
    ) {
      return;
    }

    const isRewind = e.key === '<' || e.key === ',' || e.code === 'ArrowLeft';
    const isForward = e.key === '>' || e.key === '.' || e.code === 'ArrowRight';

    if (isRewind || isForward) {
      e.preventDefault();

      const currentTime = isHls
        ? videoRef.current?.currentTime
        : playerRef.current?.getCurrentTime();

      if (currentTime === undefined || currentTime === null) return;

      let newTime = currentTime;
      if (isRewind) {
        newTime = Math.max(0, currentTime - 10);
      } else if (isForward) {
        const duration = isHls
          ? videoRef.current?.duration
          : playerRef.current?.getDuration();
        newTime = duration ? Math.min(duration, currentTime + 10) : currentTime + 10;
      }

      if (isHls && videoRef.current) {
        videoRef.current.currentTime = newTime;
      } else if (playerRef.current) {
        playerRef.current.seekTo(newTime, 'seconds');
      }

      socket.emit('seek', newTime);
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  return () => {
    window.removeEventListener('keydown', handleKeyDown);
  };
}, [isHls]);
```
