import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    // The unique index, not a pre-check, is what stops two accounts for one email.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    // select: false means a query never returns these unless it asks by name.
    passwordHash: { type: String, required: true, select: false },
    refreshTokenHash: { type: String, select: false },
    lastLoginAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      // An allow-list: a field added later stays private until it is added here.
      transform: (user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      }),
    },
  },
);

export const User = mongoose.model('User', userSchema);
