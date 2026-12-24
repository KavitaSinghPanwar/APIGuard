const mongoose = require('mongoose');

const affectedConsumerSchema = new mongoose.Schema(
  {
    consumer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consumer',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
    },
    matchedFields: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const changeSchema = new mongoose.Schema(
  {
    path: {
      type: String,
      required: true,
    },
    kind: {
      type: String,
      required: true,
      enum: ['added', 'removed', 'type_changed'],
    },
    oldType: {
      type: String,
    },
    newType: {
      type: String,
    },
    breaking: {
      type: Boolean,
      required: true,
    },
    affectedConsumers: {
      type: [affectedConsumerSchema],
      default: [],
    },
  },
  { _id: false }
);

const checkSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
      index: true,
    },
    newResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    changes: {
      type: [changeSchema],
      default: [],
    },
    breakingCount: {
      type: Number,
      required: true,
      default: 0,
    },
    safeCount: {
      type: Number,
      required: true,
      default: 0,
    },
    status: {
      type: String,
      required: true,
      enum: ['breaking', 'safe'],
    },
    baseBaselineVersion: {
      type: Number,
      required: true,
      default: 0,
    },
    isApproved: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Check', checkSchema);
