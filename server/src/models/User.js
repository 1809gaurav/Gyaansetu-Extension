const mongoose = require('mongoose');

const accessibilityPreferencesSchema = new mongoose.Schema({
  theme: { type: String, enum: ['default', 'high-contrast', 'yellow-on-black'], default: 'default' },
  fontStyle: { type: String, enum: ['system', 'lexend', 'opendyslexic'], default: 'system' },
  fontScale: { type: Number, min: 100, max: 250, default: 100 },
  ttsSpeed: { type: Number, min: 0.5, max: 3, default: 1 },
  speechLang: { type: String, enum: ['en-IN', 'en-US', 'hi-IN'], default: 'en-IN' },
  focusModeEnabled: { type: Boolean, default: false },
  controlBarEnabled: { type: Boolean, default: false },
  captionsEnabled: { type: Boolean, default: false },
  visualFlashesEnabled: { type: Boolean, default: false },
  bionicReadingEnabled: { type: Boolean, default: false }
}, { _id: false });

const extensionSessionSchema = new mongoose.Schema({
  sid: { type: String, required: true },
  deviceLabel: { type: String, required: true, maxlength: 100 },
  createdAt: { type: Date, default: Date.now },
  lastSyncedAt: { type: Date, default: null }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  age: { type: Number, min: 5, max: 120 },
  gender: { type: String, maxlength: 50 },
  targetExam: { type: String, maxlength: 100 },
  favoriteResources: { type: [String], default: [] },
  disabilityTypes: { type: [String], enum: ['visual', 'hearing', 'cognitive', 'motor', 'none'], default: [] },
  customDisabilityDescription: { type: String, maxlength: 500, default: '' },
  onboardingCompleted: { type: Boolean, default: false },
  consentAcceptedAt: { type: Date, required: true },
  preferencesVersion: { type: Number, default: 1 },
  accessibilityPreferences: { type: accessibilityPreferencesSchema, default: () => ({}) },
  extensionSessions: { type: [extensionSessionSchema], default: [] }
}, { timestamps: true });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);