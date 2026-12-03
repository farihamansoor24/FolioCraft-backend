import mongoose from 'mongoose';

const educationSchema = new mongoose.Schema(
  {
    institution: { type: String, trim: true, default: '' },
    degree: { type: String, trim: true, default: '' },
    fieldOfStudy: { type: String, trim: true, default: '' },
    startDate: { type: String, trim: true, default: '' },
    endDate: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const experienceSchema = new mongoose.Schema(
  {
    company: { type: String, trim: true, default: '' },
    position: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    startDate: { type: String, trim: true, default: '' },
    endDate: { type: String, trim: true, default: '' },
    current: { type: Boolean, default: false },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const languageSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    proficiency: { type: String, trim: true, default: 'Fluent' },
  },
  { _id: false }
);

const resumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Resume title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    template: {
      type: String,
      enum: ['classic', 'modern', 'minimal'],
      default: 'classic',
    },
    personalInfo: {
      fullName: { type: String, required: [true, 'Full name is required'], trim: true },
      jobTitle: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      location: { type: String, trim: true, default: '' },
      website: { type: String, trim: true, default: '' },
      linkedin: { type: String, trim: true, default: '' },
      profileImage: {
        url: { type: String, default: '' },
        publicId: { type: String, default: '' },
      },
    },
    profileSummary: {
      type: String,
      trim: true,
      default: '',
    },
    education: {
      type: [educationSchema],
      default: [],
    },
    experience: {
      type: [experienceSchema],
      default: [],
    },
    skills: {
      type: [String],
      default: [],
    },
    languages: {
      type: [languageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const Resume = mongoose.models.Resume || mongoose.model('Resume', resumeSchema);

export default Resume;
