/**
 * SmartServe – Full Demo Seed Script
 * Seeds: admin, 2 customers, 2 providers, addresses, bookings,
 *        booking_status_history, ratings, and chat_messages.
 *
 * Run AFTER importing schema.sql:
 *   node backend/database/seed.js
 */

import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// ── helpers ──────────────────────────────────────────────────────────────────
const hash = (pwd) => bcrypt.hash(pwd, 10);

const ref = () =>
  'SS' +
  Date.now().toString(36).toUpperCase() +
  Math.random().toString(36).slice(2, 5).toUpperCase();

// ── main ─────────────────────────────────────────────────────────────────────
const seed = async () => {
  if (!process.env.DB_USER || !process.env.DB_PASSWORD) {
    console.error('✖  Missing DB_USER or DB_PASSWORD in backend/.env');
    process.exit(1);
  }

  let conn;
  try {
    conn = await mysql.createConnection({
      host:     process.env.DB_HOST     || '127.0.0.1',
      port:     Number(process.env.DB_PORT) || 3306,
      user:     process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME     || 'smartserve_db',
      multipleStatements: true,
    });

    console.log('✔  Connected to smartserve_db');

    // ── 1. Users ──────────────────────────────────────────────────────────────
    console.log('↳  Seeding users …');
    const seedPassword = process.env.SEED_PASSWORD;
    if (!seedPassword) {
      throw new Error('Set SEED_PASSWORD environment variable before running seed.js.');
    }
    const users = [
      { name: 'SmartServe Admin',  email: 'admin@smartserve.com',    pwd: seedPassword, phone: '9876543210', role: 'admin'    },
      { name: 'Priya Sharma',      email: 'priya@example.com',       pwd: seedPassword, phone: '9000000001', role: 'customer' },
      { name: 'Rahul Verma',       email: 'rahul@example.com',       pwd: seedPassword, phone: '9000000002', role: 'customer' },
      { name: 'Mohan Electricals', email: 'mohan@providers.com',     pwd: seedPassword, phone: '9100000001', role: 'provider' },
      { name: 'Suresh Plumbing',   email: 'suresh@providers.com',    pwd: seedPassword, phone: '9100000002', role: 'provider' },
    ];

    const userIds = {};
    for (const u of users) {
      const [exist] = await conn.execute('SELECT id FROM users WHERE email = ?', [u.email]);
      if (exist.length > 0) {
        userIds[u.email] = exist[0].id;
        console.log(`   ⚠  User ${u.email} already exists (id=${exist[0].id}), skipping.`);
        continue;
      }
      const [res] = await conn.execute(
        'INSERT INTO users (name, email, password, phone, role) VALUES (?,?,?,?,?)',
        [u.name, u.email, await hash(u.pwd), u.phone, u.role],
      );
      userIds[u.email] = res.insertId;
      console.log(`   ✔  ${u.role.padEnd(8)} ${u.email}  (id=${res.insertId})`);
    }

    // ── 2. Customer Profiles ──────────────────────────────────────────────────
    console.log('↳  Seeding customer_profiles …');
    for (const email of ['priya@example.com', 'rahul@example.com']) {
      await conn.execute(
        'INSERT IGNORE INTO customer_profiles (user_id) VALUES (?)',
        [userIds[email]],
      );
    }

    // ── 3. Provider Profiles ─────────────────────────────────────────────────
    console.log('↳  Seeding provider_profiles …');
    const adminId = userIds['admin@smartserve.com'];

    const providers = [
      {
        email: 'mohan@providers.com',
        bio: 'Certified electrician with 8 years of residential wiring experience.',
        experience_years: 8,
        hourly_rate: 350.00,
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110001',
        availability_note: 'Mon–Sat, 9 AM – 7 PM',
        approval_status: 'approved',
      },
      {
        email: 'suresh@providers.com',
        bio: 'Expert plumber for leak repairs, bathroom fittings, and drain cleaning.',
        experience_years: 5,
        hourly_rate: 299.00,
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110002',
        availability_note: 'Mon–Sun, 8 AM – 8 PM',
        approval_status: 'approved',
      },
    ];

    const providerProfileIds = {};
    for (const p of providers) {
      const userId = userIds[p.email];
      const [exist] = await conn.execute(
        'SELECT id FROM provider_profiles WHERE user_id = ?', [userId],
      );
      if (exist.length > 0) {
        providerProfileIds[p.email] = exist[0].id;
        console.log(`   ⚠  Provider profile for ${p.email} exists, skipping.`);
        continue;
      }
      const [res] = await conn.execute(
        `INSERT INTO provider_profiles
           (user_id, bio, experience_years, hourly_rate, city, state, pincode,
            availability_note, approval_status, approved_by, approved_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,NOW())`,
        [userId, p.bio, p.experience_years, p.hourly_rate, p.city, p.state,
         p.pincode, p.availability_note, p.approval_status, adminId],
      );
      providerProfileIds[p.email] = res.insertId;
      console.log(`   ✔  Provider profile ${p.email}  (profile_id=${res.insertId})`);
    }

    // ── 4. Provider Services ─────────────────────────────────────────────────
    console.log('↳  Seeding provider_services …');
    // Mohan → Electrical services (ids 5–8), Suresh → Plumbing services (ids 1–4)
    const [svcRows] = await conn.execute('SELECT id, name, category_id FROM services');
    const plumbing  = svcRows.filter(s => s.category_id === 1).map(s => s.id);
    const electrical = svcRows.filter(s => s.category_id === 2).map(s => s.id);

    const psInserts = [
      ...electrical.map(sid => [providerProfileIds['mohan@providers.com'],  sid, null]),
      ...plumbing  .map(sid => [providerProfileIds['suresh@providers.com'], sid, null]),
    ];
    for (const [pid, sid, price] of psInserts) {
      await conn.execute(
        'INSERT IGNORE INTO provider_services (provider_id, service_id, custom_price) VALUES (?,?,?)',
        [pid, sid, price],
      );
    }
    console.log(`   ✔  Linked ${psInserts.length} provider-service rows`);

    // ── 5. Addresses ─────────────────────────────────────────────────────────
    console.log('↳  Seeding addresses …');
    const addressData = [
      { email: 'priya@example.com', label: 'Home', line: 'Flat 12, Rose Apartments, Lajpat Nagar', city: 'Delhi', state: 'Delhi', pincode: '110024', is_default: true },
      { email: 'rahul@example.com', label: 'Home', line: '45 Sector 9, Rohini',                    city: 'Delhi', state: 'Delhi', pincode: '110085', is_default: true },
    ];
    const addressIds = {};
    for (const a of addressData) {
      const [res] = await conn.execute(
        'INSERT INTO addresses (user_id, label, address_line, city, state, pincode, is_default) VALUES (?,?,?,?,?,?,?)',
        [userIds[a.email], a.label, a.line, a.city, a.state, a.pincode, a.is_default],
      );
      addressIds[a.email] = res.insertId;
      console.log(`   ✔  Address for ${a.email}  (id=${res.insertId})`);
    }

    // ── 6. Bookings ───────────────────────────────────────────────────────────
    console.log('↳  Seeding bookings …');
    // Priya books Mohan for "Fan Installation" (completed)
    // Rahul books Suresh for "Pipe Leak Fix" (pending)
    const fanInstall  = svcRows.find(s => s.name === 'Fan Installation');
    const pipeLeakFix = svcRows.find(s => s.name === 'Pipe Leak Fix');

    const bookingData = [
      {
        ref:          ref(),
        customer:     'priya@example.com',
        provider:     'mohan@providers.com',
        service:      fanInstall,
        addrEmail:    'priya@example.com',
        date:         '2026-10-15',
        time:         '10:00:00',
        amount:       149.00,
        pay_status:   'paid',
        status:       'completed',
        description:  'Install a new ceiling fan in the living room.',
      },
      {
        ref:          ref(),
        customer:     'rahul@example.com',
        provider:     null,
        service:      pipeLeakFix,
        addrEmail:    'rahul@example.com',
        date:         '2026-11-05',
        time:         '09:00:00',
        amount:       299.00,
        pay_status:   'pending',
        status:       'pending',
        description:  'Kitchen tap is leaking under the sink.',
      },
    ];

    const bookingIds = [];
    for (const b of bookingData) {
      const addrId = addressIds[b.addrEmail];
      const [addrRow] = await conn.execute('SELECT address_line, city FROM addresses WHERE id = ?', [addrId]);
      const [res] = await conn.execute(
        `INSERT INTO bookings
           (booking_reference, customer_id, provider_id, service_id, address_id,
            address_snapshot, city_snapshot, scheduled_date, scheduled_time,
            total_amount, payment_status, status, problem_description)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          b.ref,
          userIds[b.customer],
          b.provider ? userIds[b.provider] : null,
          b.service.id,
          addrId,
          addrRow[0].address_line,
          addrRow[0].city,
          b.date, b.time,
          b.amount, b.pay_status, b.status,
          b.description,
        ],
      );
      bookingIds.push({ id: res.insertId, ...b });
      console.log(`   ✔  Booking ${b.ref}  (${b.status})  id=${res.insertId}`);
    }

    // ── 7. Booking Status History ─────────────────────────────────────────────
    console.log('↳  Seeding booking_status_history …');
    const completedBooking = bookingIds[0];
    const statusLog = [
      { status: 'pending',     changed_by: userIds['priya@example.com'],    note: 'Booking created.' },
      { status: 'accepted',    changed_by: userIds['mohan@providers.com'],   note: 'Provider accepted.' },
      { status: 'in_progress', changed_by: userIds['mohan@providers.com'],   note: 'Work started.' },
      { status: 'completed',   changed_by: userIds['mohan@providers.com'],   note: 'Job completed successfully.' },
    ];
    for (const s of statusLog) {
      await conn.execute(
        'INSERT INTO booking_status_history (booking_id, status, changed_by, note) VALUES (?,?,?,?)',
        [completedBooking.id, s.status, s.changed_by, s.note],
      );
    }
    console.log(`   ✔  4 status history rows for booking id=${completedBooking.id}`);

    // Pending booking status history
    await conn.execute(
      'INSERT INTO booking_status_history (booking_id, status, changed_by, note) VALUES (?,?,?,?)',
      [bookingIds[1].id, 'pending', userIds['rahul@example.com'], 'Booking created.'],
    );

    // ── 8. Ratings ────────────────────────────────────────────────────────────
    console.log('↳  Seeding ratings …');
    await conn.execute(
      `INSERT IGNORE INTO ratings (booking_id, customer_id, provider_id, rating, comment)
       VALUES (?,?,?,?,?)`,
      [
        completedBooking.id,
        userIds['priya@example.com'],
        userIds['mohan@providers.com'],
        5,
        'Excellent service! Very punctual and professional.',
      ],
    );
    console.log(`   ✔  Rating for booking id=${completedBooking.id}`);

    // ── 9. Chat Messages ──────────────────────────────────────────────────────
    console.log('↳  Seeding chat_messages …');
    const chatMsgs = [
      { booking_id: completedBooking.id, sender: 'priya@example.com',  msg: 'Hello! When can you come for the fan installation?' },
      { booking_id: completedBooking.id, sender: 'mohan@providers.com', msg: 'Good morning! I will arrive at 10 AM sharp.' },
      { booking_id: completedBooking.id, sender: 'priya@example.com',  msg: 'Perfect, the door will be open. Thank you!' },
    ];
    for (const c of chatMsgs) {
      await conn.execute(
        'INSERT INTO chat_messages (booking_id, sender_id, message) VALUES (?,?,?)',
        [c.booking_id, userIds[c.sender], c.msg],
      );
    }
    console.log(`   ✔  3 chat messages seeded`);

    // ── Done ──────────────────────────────────────────────────────────────────
    console.log('\n╔══════════════════════════════════════════════════════════╗');
    console.log('║  SmartServe database seeded successfully!                ║');
    console.log('║                                                          ║');
    console.log('║  Demo accounts use the password from SEED_PASSWORD env.  ║');
    console.log('║  Admin    → admin@smartserve.com                         ║');
    console.log('║  Customer → priya@example.com / rahul@example.com        ║');
    console.log('║  Provider → mohan@providers.com / suresh@providers.com   ║');
    console.log('╚══════════════════════════════════════════════════════════╝\n');
    process.exit(0);
  } catch (err) {
    console.error('\n[SEED ERROR]', err.message);
    if (err.code === 'ECONNREFUSED')   console.error('→ MySQL not running.');
    if (err.code === 'ER_BAD_DB_ERROR') console.error('→ Run schema.sql first.');
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
};

seed();

