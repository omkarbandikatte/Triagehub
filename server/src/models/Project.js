'use strict';

const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    // Short uppercase identifier used to build human-readable ticket
    // references, e.g. key "API" + number 12 => "API-12".
    key: {
      type: String,
      required: [true, 'Project key is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z][A-Z0-9]{1,9}$/, 'Key must be 2-10 characters, letters and digits, starting with a letter'],
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: [120, 'Project name must be at most 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters'],
      default: '',
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    /**
     * Monotonically increasing counter for this project's tickets.
     *
     * Incremented with an atomic `$inc` inside findOneAndUpdate when a ticket
     * is created, so two concurrent creates can never be handed the same
     * number. Reading the max existing ticket number instead would be racy.
     */
    ticketCounter: {
      type: Number,
      default: 0,
      min: 0,
    },
    archived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectSchema.index({ archived: 1, createdAt: -1 });

projectSchema.methods.hasMember = function hasMember(userId) {
  const id = String(userId);
  return String(this.owner) === id || this.members.some((m) => String(m._id || m) === id);
};

module.exports = mongoose.model('Project', projectSchema);
