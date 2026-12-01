const mongoose = require('mongoose');

const funnelSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    productName: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1200, default: '' },
    videoUrl: { type: String, trim: true, default: '', maxlength: 2048 },
    images: { type: [String], default: [] },
    imageDescriptions: { type: [String], default: [] },
    price: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, min: 0, default: null },
    regularPrice: { type: Number, min: 0, default: null },
    currency: { type: String, trim: true, uppercase: true, default: 'NGN', maxlength: 3 },
    pixelId: { type: String, trim: true, default: '', maxlength: 32 },
    template: { type: String, enum: ['default', 'cms'], default: 'default' },
    cmsContent: {
      heading: { type: String, trim: true, maxlength: 160, default: '' },
      headingSize: { type: Number, min: 24, max: 72, default: 42 },
      body: { type: String, trim: true, maxlength: 3000, default: '' },
      bodySize: { type: Number, min: 12, max: 28, default: 16 },
      backgroundColor: { type: String, trim: true, maxlength: 20, default: '#fafaf7' },
      imageUrl: { type: String, trim: true, maxlength: 2048, default: '' },
      imageAlt: { type: String, trim: true, maxlength: 200, default: '' },
      videoUrl: { type: String, trim: true, maxlength: 2048, default: '' },
      formEnabled: { type: Boolean, default: true },
      formTitle: { type: String, trim: true, maxlength: 120, default: 'Place your order' },
      formButtonText: { type: String, trim: true, maxlength: 60, default: 'Yes, place my order' }
    },
    slug: { type: String, unique: true, index: true },
    active: { type: Boolean, default: true },
    archived: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Funnel', funnelSchema);
