const crypto = require('crypto');
const mongoose = require('mongoose');
const Funnel = require('../models/Funnel');

function slugPart(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function validateFunnelInput(body) {
  const { name, productName, description, price, costPrice, regularPrice, currency, pixelId } = body;
  if (!name?.trim() || !productName?.trim() || !Number.isFinite(Number(price))) {
    return { error: 'Funnel name, product name, and a valid price are required.' };
  }
  const numericPrice = Number(price);
  const numericCostPrice = costPrice === '' || costPrice == null ? null : Number(costPrice);
  if (numericCostPrice !== null && (!Number.isFinite(numericCostPrice) || numericCostPrice < 0)) {
    return { error: 'Product cost price must be a valid amount of zero or more.' };
  }
  const numericRegularPrice = regularPrice === '' || regularPrice == null
    ? null
    : Number(regularPrice);
  if (numericRegularPrice !== null
    && (!Number.isFinite(numericRegularPrice) || numericRegularPrice <= numericPrice)) {
    return { error: 'Regular price must be higher than today’s price.' };
  }
  const requestedVideoUrl = body.videoUrl ?? '';
  if (typeof requestedVideoUrl !== 'string') {
    return { error: 'Product video URL must be text.' };
  }
  const videoUrl = requestedVideoUrl.trim();
  if (videoUrl && (!isHttpsUrl(videoUrl) || videoUrl.length > 2048)) {
    return { error: 'Add a valid HTTPS product video URL no longer than 2048 characters.' };
  }
  const requestedImages = body.images ?? [];
  if (!Array.isArray(requestedImages)) {
    return { error: 'Product images must be provided as a list of image URLs.' };
  }
  const images = requestedImages.map((image) => (typeof image === 'string' ? image.trim() : '')).filter(Boolean);
  if (images.length > 6 || images.some((image) => !isHttpUrl(image))) {
    return { error: 'Add up to 6 valid HTTP or HTTPS product image URLs.' };
  }
  const requestedDescriptions = body.imageDescriptions ?? [];
  if (!Array.isArray(requestedDescriptions) || requestedDescriptions.length > 6
    || requestedDescriptions.some((item) => typeof item !== 'string' || item.length > 500)) {
    return { error: 'Each image description must be text no longer than 500 characters.' };
  }
  const imageDescriptions = images.map((_, index) => (requestedDescriptions[index] || '').trim());
  const template = body.template === 'cms' ? 'cms' : 'default';
  const cms = body.cmsContent && typeof body.cmsContent === 'object' ? body.cmsContent : {};
  const headingSize = Number(cms.headingSize);
  const bodySize = Number(cms.bodySize);
  const cmsContent = {
    heading: typeof cms.heading === 'string' ? cms.heading.slice(0, 160) : '',
    headingSize: Number.isFinite(headingSize) ? Math.min(72, Math.max(24, headingSize)) : 42,
    body: typeof cms.body === 'string' ? cms.body.slice(0, 3000) : '',
    bodySize: Number.isFinite(bodySize) ? Math.min(28, Math.max(12, bodySize)) : 16,
    backgroundColor: typeof cms.backgroundColor === 'string' && /^#[0-9a-f]{6}$/i.test(cms.backgroundColor)
      ? cms.backgroundColor
      : '#fafaf7',
    imageUrl: typeof cms.imageUrl === 'string' ? cms.imageUrl.trim().slice(0, 2048) : '',
    imageAlt: typeof cms.imageAlt === 'string' ? cms.imageAlt.slice(0, 200) : '',
    videoUrl: typeof cms.videoUrl === 'string' ? cms.videoUrl.trim().slice(0, 2048) : '',
    formEnabled: cms.formEnabled !== false,
    formTitle: typeof cms.formTitle === 'string' ? cms.formTitle.slice(0, 120) : 'Place your order',
    formButtonText: typeof cms.formButtonText === 'string' ? cms.formButtonText.slice(0, 60) : 'Yes, place my order'
  };
  if (cmsContent.imageUrl && !isHttpUrl(cmsContent.imageUrl)) {
    return { error: 'CMS image URL must be a valid HTTP or HTTPS URL.' };
  }
  if (cmsContent.videoUrl && !isHttpsUrl(cmsContent.videoUrl)) {
    return { error: 'CMS video URL must be a valid HTTPS URL.' };
  }
  return {
    values: {
      name,
      productName,
      description,
      videoUrl,
      images,
      imageDescriptions,
      price: numericPrice,
      costPrice: numericCostPrice,
      regularPrice: numericRegularPrice,
      currency: currency || 'NGN',
      pixelId,
      template,
      cmsContent
    }
  };
}

async function listFunnels(req, res, next) {
  try {
    const funnels = await Funnel.find({ owner: req.workspaceOwnerId, archived: { $ne: true } }).sort({ createdAt: -1 });
    res.json(funnels);
  } catch (error) {
    next(error);
  }
}

async function createFunnel(req, res, next) {
  try {
    const { error, values } = validateFunnelInput(req.body);
    if (error) return res.status(400).json({ message: error });
    const funnel = await Funnel.create({
      owner: req.workspaceOwnerId,
      ...values,
      slug: `${slugPart(values.productName) || 'product'}-${crypto.randomBytes(3).toString('hex')}`
    });
    res.status(201).json(funnel);
  } catch (error) {
    next(error);
  }
}

async function updateFunnel(req, res, next) {
  try {
    const { error, values } = validateFunnelInput(req.body);
    if (error) return res.status(400).json({ message: error });
    const funnel = await Funnel.findOneAndUpdate(
      { _id: req.params.id, owner: req.workspaceOwnerId, archived: { $ne: true } },
      { $set: values },
      { new: true, runValidators: true }
    );
    if (!funnel) return res.status(404).json({ message: 'Funnel not found.' });
    res.json(funnel);
  } catch (error) {
    next(error);
  }
}

async function deleteFunnel(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Funnel not found.' });
    }
    const funnel = await Funnel.findOneAndUpdate(
      { _id: req.params.id, owner: req.workspaceOwnerId, archived: { $ne: true } },
      { $set: { active: false, archived: true } },
      { new: true }
    );
    if (!funnel) return res.status(404).json({ message: 'Funnel not found.' });
    res.json({ message: 'Funnel deleted. Existing order and inventory history has been retained.' });
  } catch (error) {
    next(error);
  }
}

async function getPublicFunnel(req, res, next) {
  try {
    const funnel = await Funnel.findOne({ slug: req.params.slug, active: true, archived: { $ne: true } })
      .select('owner name productName description videoUrl images imageDescriptions price regularPrice currency pixelId template cmsContent slug');
    if (!funnel) return res.status(404).json({ message: 'This product page is no longer available.' });
    const relatedFunnels = await Funnel.find({
      owner: funnel.owner,
      _id: { $ne: funnel._id },
      active: true,
      archived: { $ne: true }
    })
      .select('productName images slug')
      .sort({ createdAt: -1 });
    const { owner, ...publicFunnel } = funnel.toObject();
    res.json({ ...publicFunnel, relatedFunnels });
  } catch (error) {
    next(error);
  }
}

module.exports = { listFunnels, createFunnel, updateFunnel, deleteFunnel, getPublicFunnel };
