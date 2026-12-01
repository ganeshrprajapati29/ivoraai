const mongoose = require('mongoose');
const crypto = require('crypto');

// Admin panel accounts. The first owner is created from ADMIN_EMAIL / ADMIN_PASSWORD in .env.
// Roles: owner (everything, manages admins) · admin (everything else) · editor (content, notifications) · support (users, read-only money)
const adminSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, default: '' },
    role: { type: String, enum: ['owner', 'admin', 'editor', 'support'], default: 'admin' },
    passwordHash: { type: String, required: true },
    salt: { type: String, required: true },
    active: { type: Boolean, default: true },
    lastLoginAt: Date,
    tokenVersion: { type: Number, default: 0 },
    passwordChangedAt: Date, // set when the password is changed in the console; .env no longer overrides it
  },
  { timestamps: true }
);

const hash = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString('hex');

adminSchema.methods.setPassword = function setPassword(pw) {
  this.salt = crypto.randomBytes(16).toString('hex');
  this.passwordHash = hash(pw, this.salt);
};
adminSchema.methods.checkPassword = function checkPassword(pw) {
  const h = Buffer.from(hash(pw, this.salt), 'hex');
  const stored = Buffer.from(this.passwordHash, 'hex');
  return h.length === stored.length && crypto.timingSafeEqual(h, stored);
};
adminSchema.methods.toPublic = function toPublic() {
  return { id: this._id, email: this.email, name: this.name, role: this.role, active: this.active, lastLoginAt: this.lastLoginAt, createdAt: this.createdAt };
};

const Admin = mongoose.models.Admin || mongoose.model('Admin', adminSchema);

const AuditLog =
  mongoose.models.AuditLog ||
  mongoose.model(
    'AuditLog',
    new mongoose.Schema(
      {
        admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
        adminEmail: String,
        action: { type: String, index: true },
        target: String,
        details: mongoose.Schema.Types.Mixed,
        ip: String,
      },
      { timestamps: true }
    )
  );

const Broadcast =
  mongoose.models.Broadcast ||
  mongoose.model(
    'Broadcast',
    new mongoose.Schema(
      {
        title: String,
        body: String,
        link: String,
        segment: String,
        city: String,
        status: { type: String, default: 'queued' }, // queued | sending | done | failed
        recipients: { type: Number, default: 0 },
        pushSent: { type: Number, default: 0 },
        pushFailed: { type: Number, default: 0 },
        createdBy: String,
        error: String,
      },
      { timestamps: true }
    )
  );

module.exports = { Admin, AuditLog, Broadcast };
