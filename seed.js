const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
require('dotenv').config();

const { validateEnv } = require('./utils/env');
const { normalizeEmail, validatePasswordStrength } = require('./utils/validate');
const Service = require('./models/Service');
const User = require('./models/User');

const DEFAULT_SERVICES = [
  {
    name: 'Nursing Care',
    category: 'Nursing',
    price: 800,
    duration: '1-24 hrs',
    qualification: 'B.Sc Nursing / GNM',
    icon: 'fa-user-nurse',
    color: '#0A6E72',
    image:
      'https://thumbs.dreamstime.com/b/doctor-physician-nurse-helping-senior-man-neck-exercise-rotating-patients-head-home-concept-elderly-people-health-206387692.jpg',
    description:
      'Professional nurses for medical care, wound dressing, injections, IV therapy, and continuous health monitoring at home.'
  },
  {
    name: 'Elderly Attendant',
    category: 'Elderly Care',
    price: 500,
    duration: '4-24 hrs',
    qualification: 'Caregiver Certification',
    icon: 'fa-hands-holding-heart',
    color: '#E8734A',
    image: 'https://www.portea.com/static/3b1e73010878fbf1890d579b9b3eff55/b728a/banner-img-eldercare.jpg',
    description:
      'Trained attendants for daily living assistance, companionship, mobility support, feeding, and personal hygiene care.'
  },
  {
    name: 'Physiotherapy',
    category: 'Physiotherapy',
    price: 700,
    duration: '45-90 min',
    qualification: 'BPT / MPT',
    icon: 'fa-person-walking',
    color: '#D4A017',
    image: 'https://sukino.com/wp-content/uploads/2026/02/Physiotherapy-Rehabilitation-1024x683.jpg',
    description:
      'Licensed physiotherapists for rehabilitation, pain management, mobility exercises, and post-surgery recovery programs.'
  },
  {
    name: 'Post-Hospital Care',
    category: 'Post-Hospital',
    price: 900,
    duration: '8-24 hrs',
    qualification: 'B.Sc Nursing + 2yr Exp',
    icon: 'fa-hospital',
    color: '#059669',
    image:
      'https://healthcarentsickcare.com/cdn/shop/articles/Transition_Care_and_Follow-Up_Care_8c5cff9b-61e0-40aa-8aa1-916121f6d277.jpg?v=1774356205&width=1920',
    description:
      'Comprehensive transition care after hospital discharge including medication management, wound care, and follow-up.'
  }
];

async function seed() {
  validateEnv();
  mongoose.set('sanitizeFilter', true);
  mongoose.set('strictQuery', true);
  await mongoose.connect(process.env.MONGODB_URI);

  for (const svc of DEFAULT_SERVICES) {
    await Service.updateOne({ name: svc.name }, { $setOnInsert: svc }, { upsert: true });
  }
  console.log('Seeded default service categories.');

  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL || '');
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (adminEmail || adminPassword) {
    if (!adminEmail) {
      throw new Error('ADMIN_EMAIL is invalid.');
    }
    const pwdError = validatePasswordStrength(adminPassword);
    if (pwdError) {
      throw new Error(`ADMIN_PASSWORD rejected: ${pwdError}`);
    }

    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      await User.create({
        firstName: (process.env.ADMIN_FIRST_NAME || 'System').trim(),
        lastName: (process.env.ADMIN_LAST_NAME || 'Admin').trim(),
        email: adminEmail,
        phone: (process.env.ADMIN_PHONE || '').trim(),
        password: passwordHash,
        role: 'admin'
      });
      console.log('Initial admin user created.');
    } else {
      console.log('Admin user already exists; skipped creation.');
    }
  } else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set; skipped admin creation.');
  }

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
