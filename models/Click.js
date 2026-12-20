import mongoose from 'mongoose';

const clickSchema = new mongoose.Schema({
  urlId: { type: mongoose.Schema.Types.ObjectId, ref: 'Url', required: true, index: true },
  referrer: { type: String, default: 'Direct' },
  deviceType: { type: String, default: 'Desktop' },
  clickedAt: { type: Date, default: Date.now }
});

export default mongoose.model('Click', clickSchema);