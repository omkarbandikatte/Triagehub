'use strict';

const mongoose = require('mongoose');
const {
  STATUS_VALUES,
  PRIORITY_VALUES,
  PRIORITY_RANK,
  TICKET_STATUS,
  TICKET_PRIORITY,
} = require('../utils/constants');

const activitySchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    field: { type: String, required: true },
    from: { type: String, default: null },
    to: { type: String, default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ticketSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    // Sequential within a project; combined with the project key this gives
    // the reference users actually talk about ("API-12").
    number: {
      type: Number,
      required: true,
      min: 1,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [160, 'Title must be at most 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [5000, 'Description must be at most 5000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: STATUS_VALUES,
      default: TICKET_STATUS.OPEN,
      index: true,
    },
    priority: {
      type: String,
      enum: PRIORITY_VALUES,
      default: TICKET_PRIORITY.MEDIUM,
      index: true,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 10,
        message: 'A ticket can have at most 10 tags',
      },
    },
    dueDate: {
      type: Date,
      default: null,
    },
    // Numeric copy of `priority` so tickets can be sorted by severity
    // (sorting the string would give critical < high < low < medium).
    // Set automatically in the pre-validate hook below; never sent by clients.
    priorityRank: {
      type: Number,
      default: 0,
    },
    // Stamped when the ticket reaches `resolved` and cleared if it is
    // reopened; used by the dashboard to compute mean time to resolution.
    resolvedAt: {
      type: Date,
      default: null,
    },
    activity: {
      type: [activitySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// One ticket number per project. This is the database-level guarantee that
// backs the atomic counter increment in the ticket service.
ticketSchema.index({ project: 1, number: 1 }, { unique: true });

// Supports the default list view: tickets of one project, newest first,
// optionally narrowed by status.
ticketSchema.index({ project: 1, status: 1, createdAt: -1 });
ticketSchema.index({ assignee: 1, status: 1 });

// Keep the numeric rank in step with the priority label on every save.
ticketSchema.pre('validate', function syncPriorityRank(next) {
  this.priorityRank = PRIORITY_RANK[this.priority] || 0;
  next();
});

ticketSchema.virtual('reference').get(function reference() {
  const key = this.project && this.project.key ? this.project.key : null;
  return key ? `${key}-${this.number}` : String(this.number);
});

module.exports = mongoose.model('Ticket', ticketSchema);
