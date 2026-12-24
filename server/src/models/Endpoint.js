const mongoose = require('mongoose');

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const endpointSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    method: {
      type: String,
      required: true,
      enum: HTTP_METHODS,
      uppercase: true,
    },
    path: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    // Tracks whether a baseline has been saved so valid JSON values like null or [] still count
    hasBaseline: {
      type: Boolean,
      default: false,
    },
    baselineResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    baselineVersion: {
      type: Number,
      default: 0,
    },
    baselineUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Endpoint', endpointSchema);
module.exports.HTTP_METHODS = HTTP_METHODS;
