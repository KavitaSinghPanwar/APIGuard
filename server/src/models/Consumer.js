const mongoose = require('mongoose');

const CONSUMER_TYPES = ['screen', 'service'];

const consumerSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: CONSUMER_TYPES,
    },
    usedFields: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Consumer', consumerSchema);
module.exports.CONSUMER_TYPES = CONSUMER_TYPES;
