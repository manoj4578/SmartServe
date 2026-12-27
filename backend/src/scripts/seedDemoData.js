import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { env } from '../config/environment.js';
import pool, { closeDbPool } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Guard: NEVER run demo seed in production
if (process.env.NODE_ENV === 'production' || env.isProduction) {
  console.error('[SEED DEMO] Refusing to execute when NODE_ENV=production.');
  process.exit(1);
}

// Require common demo password via temporary DEMO_PASSWORD env variable
const DEMO_PASSWORD = process.env.DEMO_PASSWORD;
if (!DEMO_PASSWORD || DEMO_PASSWORD.length < 8) {
  console.error(
    '[SEED DEMO] Please supply a temporary DEMO_PASSWORD environment variable (at least 8 characters).\n' +
    'Example (PowerShell): $env:DEMO_PASSWORD="YourTempPassword"; npm.cmd run seed:demo'
  );
  process.exit(1);
}

// 14 realistic Indian demo providers (2 per active category => 1–2 max per active service)
const DEMO_PROVIDERS = [
  // Plumbing
  {
    categorySlug: 'plumbing',
    name: 'Rajesh Sharma',
    email: 'rajesh.plumber@smartserve.test',
    phone: '9800001001',
    experience_years: 7,
    hourly_rate: 350,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243001',
    bio: 'Experienced residential plumber specializing in pipe leak repairs, bathroom fittings, and quick drain unclogging.',
    availability_note: 'Mon–Sat, 9 AM – 7 PM',
  },
  {
    categorySlug: 'plumbing',
    name: 'Vikram Verma',
    email: 'vikram.plumber@smartserve.test',
    phone: '9800001002',
    experience_years: 4,
    hourly_rate: 300,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243005',
    bio: 'Reliable plumbing technician focused on tap installations, concealed pipe fixes, and neat bathroom work.',
    availability_note: 'Tue–Sun, 10 AM – 6 PM',
  },
  // Electrical
  {
    categorySlug: 'electrical',
    name: 'Suresh Yadav',
    email: 'suresh.electric@smartserve.test',
    phone: '9800001003',
    experience_years: 8,
    hourly_rate: 400,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243001',
    bio: 'Certified home electrician handling complete house wiring, MCB panels, fan mounting, and switchboard repairs safely.',
    availability_note: 'Mon–Sat, 8 AM – 7 PM',
  },
  {
    categorySlug: 'electrical',
    name: 'Amit Kumar',
    email: 'amit.electric@smartserve.test',
    phone: '9800001004',
    experience_years: 5,
    hourly_rate: 320,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243005',
    bio: 'Detail-oriented electrical specialist for inverter wiring, circuit breaker replacements, and fixture fittings.',
    availability_note: 'Mon–Sun, 9 AM – 8 PM',
  },
  // AC Repair
  {
    categorySlug: 'ac-repair',
    name: 'Deepak Tiwari',
    email: 'deepak.ac@smartserve.test',
    phone: '9800001005',
    experience_years: 9,
    hourly_rate: 550,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243001',
    bio: 'HVAC technician skilled in split and window AC servicing, gas refilling, cooling diagnostics, and fresh installations.',
    availability_note: 'Mon–Sat, 9 AM – 7 PM',
  },
  {
    categorySlug: 'ac-repair',
    name: 'Imran Khan',
    email: 'imran.ac@smartserve.test',
    phone: '9800001006',
    experience_years: 6,
    hourly_rate: 480,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243005',
    bio: 'Prompt AC repair specialist providing foam-jet cleaning, PCB checks, leak fixing, and seasonal maintenance.',
    availability_note: 'Mon–Sun, 10 AM – 7 PM',
  },
  // Cleaning
  {
    categorySlug: 'cleaning',
    name: 'Sunita Devi',
    email: 'sunita.cleaning@smartserve.test',
    phone: '9800001007',
    experience_years: 5,
    hourly_rate: 350,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243001',
    bio: 'Dedicated home cleaning professional offering thorough kitchen degreasing, sofa shampooing, and full deep cleans.',
    availability_note: 'Mon–Sat, 8 AM – 5 PM',
  },
  {
    categorySlug: 'cleaning',
    name: 'Kavita Joshi',
    email: 'kavita.cleaning@smartserve.test',
    phone: '9800001008',
    experience_years: 3,
    hourly_rate: 280,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243005',
    bio: 'Careful cleaning specialist using safe household products for carpets, upholstery, bathrooms, and kitchens.',
    availability_note: 'Mon–Sun, 9 AM – 6 PM',
  },
  // Maid
  {
    categorySlug: 'maid',
    name: 'Rekha Gupta',
    email: 'rekha.maid@smartserve.test',
    phone: '9800001009',
    experience_years: 6,
    hourly_rate: 200,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243001',
    bio: 'Trustworthy daily housekeeping helper experienced in sweeping, mopping, dusting, and hygienic utensil washing.',
    availability_note: 'Mon–Sun, 7 AM – 2 PM',
  },
  {
    categorySlug: 'maid',
    name: 'Geeta Patel',
    email: 'geeta.maid@smartserve.test',
    phone: '9800001010',
    experience_years: 4,
    hourly_rate: 180,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243005',
    bio: 'Punctual household assistant providing everyday cleaning, kitchen tidying, and organized home upkeep.',
    availability_note: 'Mon–Sat, 8 AM – 4 PM',
  },
  // Carpentry
  {
    categorySlug: 'carpentry',
    name: 'Manish Mishra',
    email: 'manish.carpenter@smartserve.test',
    phone: '9800001011',
    experience_years: 10,
    hourly_rate: 420,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243001',
    bio: 'Master carpenter experienced in custom door fittings, sturdy furniture repair, hinges, and mortise lock setup.',
    availability_note: 'Mon–Sat, 9 AM – 6 PM',
  },
  {
    categorySlug: 'carpentry',
    name: 'Arjun Rawat',
    email: 'arjun.carpenter@smartserve.test',
    phone: '9800001012',
    experience_years: 5,
    hourly_rate: 340,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243005',
    bio: 'Skilled woodworker handling cabinet alignments, bed repairs, window latches, and digital or standard locks.',
    availability_note: 'Tue–Sun, 9:30 AM – 6:30 PM',
  },
  // Appliance Repair
  {
    categorySlug: 'appliance-repair',
    name: 'Nitin Saxena',
    email: 'nitin.appliance@smartserve.test',
    phone: '9800001013',
    experience_years: 8,
    hourly_rate: 500,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243001',
    bio: 'Multi-brand appliance technician servicing refrigerators, washing machines, microwaves, and LED televisions.',
    availability_note: 'Mon–Sat, 10 AM – 7 PM',
  },
  {
    categorySlug: 'appliance-repair',
    name: 'Rohit Chauhan',
    email: 'rohit.appliance@smartserve.test',
    phone: '9800001014',
    experience_years: 4,
    hourly_rate: 420,
    city: 'Bareilly',
    state: 'Uttar Pradesh',
    pincode: '243005',
    bio: 'Dependable repair specialist for cooling faults, drum noise issues, microwave heating errors, and TV displays.',
    availability_note: 'Mon–Sun, 9:30 AM – 7 PM',
  },
];

// 5 realistic Indian demo customers (.test domain, Bareilly addresses matching seeded providers)
const DEMO_CUSTOMERS = [
  {
    name: 'Aarav Singh',
    email: 'aarav.customer@smartserve.test',
    phone: '9800002001',
    address: { label: 'Home', address_line: '12 Civil Lines, Near Stadium Road', city: 'Bareilly', state: 'Uttar Pradesh', pincode: '243001' },
  },
  {
    name: 'Priya Nair',
    email: 'priya.customer@smartserve.test',
    phone: '9800002002',
    address: { label: 'Home', address_line: '45 Rajendra Nagar, Block B', city: 'Bareilly', state: 'Uttar Pradesh', pincode: '243005' },
  },
  {
    name: 'Karan Malhotra',
    email: 'karan.customer@smartserve.test',
    phone: '9800002003',
    address: { label: 'Home', address_line: '8 Model Town, Lane 3', city: 'Bareilly', state: 'Uttar Pradesh', pincode: '243001' },
  },
  {
    name: 'Neha Agarwal',
    email: 'neha.customer@smartserve.test',
    phone: '9800002004',
    address: { label: 'Home', address_line: '27 DD Puram, Sector 2', city: 'Bareilly', state: 'Uttar Pradesh', pincode: '243005' },
  },
  {
    name: 'Rohan Kapoor',
    email: 'rohan.customer@smartserve.test',
    phone: '9800002005',
    address: { label: 'Home', address_line: '103 Cantt Road, Near Park', city: 'Bareilly', state: 'Uttar Pradesh', pincode: '243001' },
  },
];

const run = async () => {
  const stats = {
    providersCreated: 0,
    providersSkipped: 0,
    providersFailed: 0,
    customersCreated: 0,
    customersSkipped: 0,
    customersFailed: 0,
    serviceLinksAdded: 0,
    serviceLinksSkipped: 0,
  };

  try {
    // 1. Load active services grouped by category slug directly from MySQL
    const [activeServices] = await pool.query(`
      SELECT s.id, s.name, s.category_id, sc.slug AS category_slug, sc.name AS category_name
      FROM services s
      JOIN service_categories sc ON sc.id = s.category_id
      WHERE s.is_active = TRUE AND sc.is_active = TRUE
      ORDER BY sc.id, s.id
    `);

    const servicesBySlug = new Map();
    for (const svc of activeServices) {
      if (!servicesBySlug.has(svc.category_slug)) {
        servicesBySlug.set(svc.category_slug, []);
      }
      servicesBySlug.get(svc.category_slug).push(svc);
    }

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

    // 2. Seed Demo Providers (idempotent, transactional per provider)
    const providerReportRows = [];
    for (const prov of DEMO_PROVIDERS) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        const [existingUsers] = await connection.query(
          'SELECT id, role FROM users WHERE email = ? LIMIT 1',
          [prov.email]
        );

        let userId;
        let providerProfileId;

        if (existingUsers.length > 0) {
          userId = existingUsers[0].id;
          const [existingProfile] = await connection.query(
            'SELECT id FROM provider_profiles WHERE user_id = ? LIMIT 1',
            [userId]
          );
          if (existingProfile.length > 0) {
            providerProfileId = existingProfile[0].id;
          } else {
            const [ppIns] = await connection.query(
              `INSERT INTO provider_profiles
                 (user_id, bio, experience_years, hourly_rate, city, state, pincode, is_available, availability_note, approval_status, approved_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 'approved', NOW())`,
              [userId, prov.bio, prov.experience_years, prov.hourly_rate, prov.city, prov.state, prov.pincode, prov.availability_note]
            );
            providerProfileId = ppIns.insertId;
          }
          stats.providersSkipped++;
        } else {
          const [uIns] = await connection.query(
            `INSERT INTO users (name, email, password, phone, role, is_active, email_verified_at)
             VALUES (?, ?, ?, ?, 'provider', 1, NOW())`,
            [prov.name, prov.email, passwordHash, prov.phone]
          );
          userId = uIns.insertId;

          const [ppIns] = await connection.query(
            `INSERT INTO provider_profiles
               (user_id, bio, experience_years, hourly_rate, city, state, pincode, is_available, availability_note, approval_status, approved_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 'approved', NOW())`,
            [userId, prov.bio, prov.experience_years, prov.hourly_rate, prov.city, prov.state, prov.pincode, prov.availability_note]
          );
          providerProfileId = ppIns.insertId;
          stats.providersCreated++;
        }

        // Link category services (FK: provider_services.provider_id -> provider_profiles.id)
        // Enforce MAX 2 approved active providers per active service
        const catServices = servicesBySlug.get(prov.categorySlug) || [];
        const assignedNames = [];

        for (const svc of catServices) {
          const [alreadyLinked] = await connection.query(
            'SELECT id FROM provider_services WHERE provider_id = ? AND service_id = ? LIMIT 1',
            [providerProfileId, svc.id]
          );

          if (alreadyLinked.length > 0) {
            stats.serviceLinksSkipped++;
            assignedNames.push(svc.name);
            continue;
          }

          const [[countRow]] = await connection.query(
            `SELECT COUNT(*) AS cnt
             FROM provider_services ps
             JOIN provider_profiles pp ON pp.id = ps.provider_id
             JOIN users u ON u.id = pp.user_id
             WHERE ps.service_id = ?
               AND ps.is_active = TRUE
               AND pp.approval_status = 'approved'
               AND u.is_active = TRUE`,
            [svc.id]
          );

          if (Number(countRow.cnt) < 2) {
            await connection.query(
              'INSERT INTO provider_services (provider_id, service_id, is_active) VALUES (?, ?, TRUE)',
              [providerProfileId, svc.id]
            );
            stats.serviceLinksAdded++;
            assignedNames.push(svc.name);
          } else {
            stats.serviceLinksSkipped++;
          }
        }

        await connection.commit();
        providerReportRows.push({
          name: prov.name,
          email: prov.email,
          category: prov.categorySlug,
          city: `${prov.city} (${prov.pincode})`,
          services: assignedNames.join(', ') || '—',
        });
      } catch (err) {
        await connection.rollback();
        stats.providersFailed++;
        console.error(`[SEED DEMO] Failed provider ${prov.email}:`, err.message);
      } finally {
        connection.release();
      }
    }

    // 3. Seed 5 Demo Customers (idempotent, transactional per customer)
    const customerReportRows = [];
    for (const cust of DEMO_CUSTOMERS) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        const [existingUsers] = await connection.query(
          'SELECT id FROM users WHERE email = ? LIMIT 1',
          [cust.email]
        );

        let userId;
        if (existingUsers.length > 0) {
          userId = existingUsers[0].id;
          stats.customersSkipped++;
        } else {
          const [uIns] = await connection.query(
            `INSERT INTO users (name, email, password, phone, role, is_active, email_verified_at)
             VALUES (?, ?, ?, ?, 'customer', 1, NOW())`,
            [cust.name, cust.email, passwordHash, cust.phone]
          );
          userId = uIns.insertId;
          stats.customersCreated++;
        }

        // Ensure customer_profiles row exists
        const [cpRows] = await connection.query(
          'SELECT id FROM customer_profiles WHERE user_id = ? LIMIT 1',
          [userId]
        );
        if (cpRows.length === 0) {
          await connection.query(
            'INSERT INTO customer_profiles (user_id) VALUES (?)',
            [userId]
          );
        }

        // Ensure default address exists
        const [addrRows] = await connection.query(
          'SELECT id FROM addresses WHERE user_id = ? LIMIT 1',
          [userId]
        );
        if (addrRows.length === 0) {
          await connection.query(
            `INSERT INTO addresses (user_id, label, address_line, city, state, pincode, is_default)
             VALUES (?, ?, ?, ?, ?, ?, 1)`,
            [
              userId,
              cust.address.label,
              cust.address.address_line,
              cust.address.city,
              cust.address.state,
              cust.address.pincode,
            ]
          );
        }

        await connection.commit();
        customerReportRows.push({
          name: cust.name,
          email: cust.email,
          city: `${cust.address.city} (${cust.address.pincode})`,
        });
      } catch (err) {
        await connection.rollback();
        stats.customersFailed++;
        console.error(`[SEED DEMO] Failed customer ${cust.email}:`, err.message);
      } finally {
        connection.release();
      }
    }

    // 4. Write DEMO_ACCOUNTS.md WITHOUT the actual password
    const mdLines = [
      '# SmartServe Demo Accounts',
      '',
      '> **Password Notice:** All seeded demo accounts share the password supplied through the temporary `DEMO_PASSWORD` environment variable when `npm run seed:demo` was executed. The actual password is intentionally omitted from this file.',
      '',
      '## Demo Customers (Role: `customer`)',
      '',
      '| Name | Email | Default Location |',
      '|---|---|---|',
      ...customerReportRows.map((c) => `| ${c.name} | \`${c.email}\` | ${c.city} |`),
      '',
      '## Demo Service Providers (Role: `provider`)',
      '',
      '| Name | Email | Location | Services Offered |',
      '|---|---|---|---|',
      ...providerReportRows.map((p) => `| ${p.name} | \`${p.email}\` | ${p.city} | ${p.services} |`),
      '',
    ];

    await fs.writeFile(
      path.join(__dirname, 'DEMO_ACCOUNTS.md'),
      mdLines.join('\n'),
      'utf8'
    );

    // 5. Print summary
    console.log('\n=== SmartServe Demo Seed Summary ===');
    console.log(`Providers created:     ${stats.providersCreated}`);
    console.log(`Providers skipped:     ${stats.providersSkipped}`);
    console.log(`Providers failed:      ${stats.providersFailed}`);
    console.log(`Customers created:     ${stats.customersCreated}`);
    console.log(`Customers skipped:     ${stats.customersSkipped}`);
    console.log(`Customers failed:      ${stats.customersFailed}`);
    console.log(`Service links added:   ${stats.serviceLinksAdded}`);
    console.log(`Service links skipped: ${stats.serviceLinksSkipped}`);
    console.log('Report written to:     backend/src/scripts/DEMO_ACCOUNTS.md');
  } finally {
    await closeDbPool();
  }
};

run().catch((err) => {
  console.error('[SEED DEMO] Fatal error:', err.message);
  process.exit(1);
});
