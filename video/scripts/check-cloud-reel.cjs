const { readFileSync } = require('node:fs');

const { streams, format } = JSON.parse(readFileSync(0, 'utf8'));
const [video] = streams;
const duration = Number(format.duration);

if (streams.length !== 1 || video.codec_type !== 'video' || video.codec_name !== 'h264'
    || video.width !== 1080 || video.height !== 1920 || video.pix_fmt !== 'yuv420p'
    || video.avg_frame_rate !== '30/1' || !Number.isFinite(duration) || duration < 3 || duration > 180) {
  throw new Error('Expected a silent 1080x1920 H.264 Reel, yuv420p, 30 fps, from 3 to 180 seconds.');
}

console.log(`Verified 1080×1920 H.264, 30 fps, ${duration.toFixed(1)} seconds.`);
