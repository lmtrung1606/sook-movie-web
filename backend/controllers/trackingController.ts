import VisitLog from '../models/VisitLog';

export const trackVisit = async (req, res) => {
  try {
    const { username, deviceId } = req.body;
    
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'Unknown IP';
    const userAgent = req.headers['user-agent'] || 'Unknown Device';
    const clientIp = (Array.isArray(ip) ? ip[0] : ip).split(',')[0].trim();
    const clientUsername = username || 'Guest';
    const clientDeviceId = deviceId || clientIp; // Fallback to IP if no deviceId

    // Chỉ đếm 1 Thiết bị mỗi ngày
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let existingLog = await VisitLog.findOne({
      deviceId: clientDeviceId,
      visitedAt: { $gte: today }
    });

    if (existingLog) {
      // Nếu trước đó là Guest mà giờ đăng nhập thì cập nhật tên
      if (existingLog.username === 'Guest' && clientUsername !== 'Guest') {
        existingLog.username = clientUsername;
      }
      existingLog.visitedAt = new Date(); // Cập nhật thời gian truy cập gần nhất
      await existingLog.save();
    } else {
      let location = 'Localhost';
      if (clientIp !== '::1' && clientIp !== '127.0.0.1') {
        try {
          const res = await fetch(`http://ip-api.com/json/${clientIp}`);
          const geo = await res.json();
          if (geo.status === 'success') {
            location = `${geo.city}, ${geo.country}`;
          } else {
            location = 'Unknown Location';
          }
        } catch (e) {
          console.error('GeoIP Error:', e);
          location = 'Unknown Location';
        }
      }

      const newLog = new VisitLog({
        ip: clientIp,
        deviceId: clientDeviceId,
        userAgent,
        username: clientUsername,
        location
      });
      await newLog.save();
    }

    res.status(200).json({ success: true, message: 'Visit logged' });
  } catch (error) {
    console.error('Track Visit Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
