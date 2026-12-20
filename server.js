import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { nanoid } from 'nanoid';
import validator from 'validator';

dotenv.config();

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5000;
const DATA_FILE = path.resolve('data.json');

app.use(express.json());
app.use(express.static('public'));

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = { urls: [], clicks: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getDeviceType(ua = '') {
  if (/tablet|ipad/i.test(ua)) return 'Tablet';
  if (/mobile|android|iphone/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

app.post('/api/urls', (req, res) => {
  const { originalUrl } = req.body;

  if (!originalUrl || !validator.isURL(originalUrl, { require_protocol: true })) {
    return res.status(400).json({ error: 'Enter a valid URL starting with http:// or https://' });
  }

  const data = readData();
  const shortCode = nanoid(7);
  const newUrl = {
    _id: nanoid(10),
    originalUrl,
    shortCode,
    totalClicks: 0,
    createdAt: new Date().toISOString()
  };

  data.urls.unshift(newUrl);
  writeData(data);

  const liveBaseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
  res.status(201).json({
    ...newUrl,
    shortUrl: `${liveBaseUrl}/${shortCode}`
  });
});

app.get('/api/urls', (req, res) => {
  const data = readData();
  res.json(data.urls);
});

app.get('/api/urls/:id/analytics', (req, res) => {
  const data = readData();
  const urlDoc = data.urls.find((u) => u._id === req.params.id);
  if (!urlDoc) return res.status(404).json({ error: 'URL not found' });

  const urlClicks = data.clicks
    .filter((c) => c.urlId === urlDoc._id)
    .slice(0, 50);

  const devices = urlClicks.reduce((acc, c) => {
    acc[c.deviceType] = (acc[c.deviceType] || 0) + 1;
    return acc;
  }, {});

  res.json({
    shortCode: urlDoc.shortCode,
    originalUrl: urlDoc.originalUrl,
    totalClicks: urlDoc.totalClicks,
    devices,
    recentClicks: urlClicks
  });
});

app.get('/:shortCode', (req, res) => {
  const data = readData();
  const urlDoc = data.urls.find((u) => u.shortCode === req.params.shortCode);
  if (!urlDoc) return res.status(404).send('Short URL not found');

  urlDoc.totalClicks += 1;
  data.clicks.unshift({
    urlId: urlDoc._id,
    referrer: req.get('Referer') || 'Direct',
    deviceType: getDeviceType(req.get('User-Agent')),
    clickedAt: new Date().toISOString()
  });
  writeData(data);

  res.redirect(302, urlDoc.originalUrl);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});