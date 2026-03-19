const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const subscriptionSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now }
});
const Subscription = mongoose.models.Subscription || mongoose.model('Subscription', subscriptionSchema);

const statusSchema = new mongoose.Schema({
  trainNo: String,
  lastStation: String,
  nextStation: String,
  etaMinutes: Number,
  updatedAt: { type: Date, default: Date.now }
});
const TrainStatus = mongoose.models.TrainStatus || mongoose.model('TrainStatus', statusSchema);

let inMemorySubscriptions = [];
let inMemoryStatus = { trainNo: '', lastStation: '', nextStation: '', etaMinutes: 0, updatedAt: new Date() };

app.get('/status', async (req, res) => {
  try {
    let latest;
    if (mongoose.connection.readyState === 1) {
      latest = await TrainStatus.findOne().sort({ updatedAt: -1 });
    } else {
      latest = inMemoryStatus;
    }

    if (!latest || latest.nextStation !== process.env.TRAIN_UDAIPUR_CODE || latest.lastStation !== process.env.TRAIN_DEBARI_CODE) {
      return res.json({ status: 'ROUTE_CLEAR' });
    }

    return res.json({
      status: 'TRAIN_PRESENT',
      trainNo: latest.trainNo,
      eta: latest.etaMinutes,
      lastStation: latest.lastStation,
      nextStation: latest.nextStation,
      updatedAt: latest.updatedAt
    });
  } catch (error) {
    console.error('status error', error);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/subscribe', async (req, res) => {
  const { token } = req.body;
  try {
    if (token) {
      if (mongoose.connection.readyState === 1) {
        const existing = await Subscription.findOne({ token });
        if (!existing) await Subscription.create({ token });
      } else {
        if (!inMemorySubscriptions.includes(token)) inMemorySubscriptions.push(token);
      }
    }
    return res.json({ success: true, token: token || null });
  } catch (error) {
    console.error('subscribe error', error);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/check', async (req, res) => {
  try {
    const results = await runTrainCheck();
    res.json({ success: true, results });
  } catch (error) {
    console.error('check error', error);
    res.status(500).json({ error: 'Server error' });
  }
});

async function fetchLiveTrains() {
  const trainApiUrl = process.env.TRAIN_API_URL;
  if (!trainApiUrl) {
    // No configured train API; return empty list so status is ROUTE_CLEAR by default.
    console.warn('No TRAIN_API_URL configured; skipping live train fetch.');
    return [];
  }

  try {
    const response = await axios.get(trainApiUrl);
    const data = response.data;
    // If this is RailRadar style or other API with `trains` array
    const trains = Array.isArray(data.trains) ? data.trains : data;
    if (!Array.isArray(trains)) {
      console.warn('Train API returned unexpected format; expected array');
      return [];
    }

    return trains.map((train) => ({
      trainNo: train.train_number || train.trainNo || train.number || train.train_no || 'UNKNOWN',
      lastStation: train.last_station_code || train.lastStation || train.last_station || '',
      nextStation: train.next_station_code || train.nextStation || train.next_station || '',
      etaMinutes: Number(train.eta_minutes || train.eta || train.eta_minute || train.etaInMinutes || 0)
    }));
  } catch (error) {
    console.warn('train API call failed, returning no trains', error.message || error);
    return [];
  }
}

async function runTrainCheck() {
  const trains = await fetchLiveTrains();
  const debari = process.env.TRAIN_DEBARI_CODE || 'DEBARI';
  const udaipur = process.env.TRAIN_UDAIPUR_CODE || 'UDAIPUR';

  const onSegment = trains.find((t) => t.lastStation === debari && t.nextStation === udaipur);

  if (!onSegment) {
    const statusDoc = { trainNo: '', lastStation: '', nextStation: '', etaMinutes: 0, updatedAt: new Date() };
    if (mongoose.connection.readyState === 1) {
      await TrainStatus.create(statusDoc);
    } else {
      inMemoryStatus = statusDoc;
    }
    return { found: false, message: 'Route clear' };
  }

  const statusDoc = {
    trainNo: onSegment.trainNo,
    lastStation: onSegment.lastStation,
    nextStation: onSegment.nextStation,
    etaMinutes: onSegment.etaMinutes,
    updatedAt: new Date()
  };
  if (mongoose.connection.readyState === 1) {
    await TrainStatus.create(statusDoc);
  } else {
    inMemoryStatus = statusDoc;
  }

  console.log(`Train ${onSegment.trainNo} detected on route with ETA ${onSegment.etaMinutes} min.`);
  return { found: true, train: onSegment };
}

async function startScheduler() {
  const intervalSeconds = Number(process.env.CHECK_INTERVAL_SECONDS || 120);
  setInterval(async () => {
    try {
      const result = await runTrainCheck();
      console.log('[Scheduler] check result', result);
    } catch (error) {
      console.error('[Scheduler] check failed', error);
    }
  }, intervalSeconds * 1000);
}

async function start() {
  if (process.env.MONGODB_URI) {
    try {
      await mongoose.connect(process.env.MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
      console.log('MongoDB connected');
    } catch (error) {
      console.error('MongoDB connection failed', error);
    }
  } else {
    console.warn('No MONGODB_URI provided; running with local memory only (no persistence).');
  }

  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    startScheduler();
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Kill the process on that port or set PORT to another value.`);
      process.exit(1);
    } else {
      console.error('Server failed to start:', err);
      process.exit(1);
    }
  });
}

start();
