const bcrypt = require('bcryptjs');
const { Role, User, CustomerProfile, StaffProfile } = require('../models/AuthModels');
const { Destination, TourPackage, Service } = require('../models/CatalogModels');
const {
  HomepageSection,
  AboutContent,
  CompanySettings,
  BlogCategory,
  BlogPost,
  GalleryItem,
  Review,
  Faq,
} = require('../models/CmsModels');
const { ROLE_PERMISSIONS } = require('../middleware/auth');
const { CustomTripRequest } = require('../models/OperationsModels');

async function seedDatabase() {
  // 1. Seed Roles (administrator + customer only)
  const roleDefs = [
    { name: 'super_admin', label: 'Super Admin', description: 'Environment-configured administrator', permissions: ROLE_PERMISSIONS.super_admin },
    { name: 'admin', label: 'Admin', description: 'Website content and customer management', permissions: ROLE_PERMISSIONS.admin },
    { name: 'customer', label: 'Customer', description: 'Customer portal & custom trip planner', permissions: ROLE_PERMISSIONS.customer },
  ];

  const rolesMap = {};
  for (const r of roleDefs) {
    let role = await Role.findOne({ name: r.name });
    if (!role) {
      role = await Role.create(r);
    }
    rolesMap[r.name] = role;
  }

  // Retire manager/staff roles and their accounts.
  await Role.deleteMany({ name: { $in: ['manager', 'staff'] } });
  const retiredUsers = await User.find({ roleName: { $in: ['manager', 'staff'] } }).select('_id').lean();
  if (retiredUsers.length) {
    const retiredIds = retiredUsers.map((u) => u._id);
    await CustomTripRequest.updateMany(
      { assignedStaffId: { $in: retiredIds } },
      { $set: { assignedStaffId: null } }
    );
    await StaffProfile.deleteMany({ userId: { $in: retiredIds } });
    await User.deleteMany({ _id: { $in: retiredIds } });
    console.log(`Removed ${retiredIds.length} retired manager/staff account(s).`);
  }

  // Admin access is controlled only by ADMIN_EMAIL/ADMIN_PASSWORD in .env.
  const envAdminEmail = String(process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  if (envAdminEmail) {
    const staleAdmins = await User.find({
      roleName: { $in: ['super_admin', 'admin'] },
      email: { $ne: envAdminEmail },
    }).select('_id').lean();
    if (staleAdmins.length) {
      await User.deleteMany({ _id: { $in: staleAdmins.map((u) => u._id) } });
      console.log(`Removed ${staleAdmins.length} admin account(s) not configured in ADMIN_EMAIL.`);
    }
  } else {
    console.warn('ADMIN_EMAIL is not set. Admin login is disabled until it is configured in .env.');
  }

  // Demo credentials are for local development only.
  if (process.env.NODE_ENV !== 'production') {
    const existingCustomer = await User.findOne({ email: 'customer@example.com' });
    if (!existingCustomer) {
      const passwordHash = await bcrypt.hash('Customer@123456', 12);
      const created = await User.create({
        email: 'customer@example.com',
        passwordHash,
        fullName: 'Sarah Jenkins',
        roleName: 'customer',
        roleId: rolesMap.customer._id,
        isActive: true,
      });
      await CustomerProfile.create({
        userId: created._id,
        fullName: created.fullName,
        phone: '+44 7700 900123',
        whatsapp: '+44 7700 900123',
        country: 'United Kingdom',
      });
    }
  }

  // 3. Seed Company Settings
  const settingsCount = await CompanySettings.countDocuments();
  if (settingsCount === 0) {
    await CompanySettings.create({
      singletonKey: 'settings',
      companyName: 'Silk Route Trails Pakistan',
      tagline: 'Discover Pakistan. Experience Beyond Borders.',
      phone: '+92 300 123 4567',
      whatsapp: '923001234567',
      email: 'info@silkroutetrails.pk',
      officeAddress: 'Suite 14, Executive Tower, Blue Area, Islamabad, Pakistan 44000',
      licenseAuthority: 'Government of Pakistan',
      licenseNumber: 'DTS-1482',
      googleMapsEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3318.8!2d73.0551!3d33.7104!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMzPCsDQyJzM3LjQiTiA3M8KwMDMnMTguNCJF!5e0!3m2!1sen!2spk!4v1700000000000',
      workingHours: [
        { day: 'Monday – Friday', hours: '9:00 AM – 7:00 PM PKT', isClosed: false },
        { day: 'Saturday', hours: '10:00 AM – 5:00 PM PKT', isClosed: false },
        { day: 'Sunday', hours: 'Closed (24/7 WhatsApp for active tours)', isClosed: true },
      ],
      socialLinks: {
        facebook: 'https://facebook.com/silkroutetrails',
        instagram: 'https://instagram.com/silkroutetrails',
        youtube: 'https://youtube.com/@silkroutetrails',
        tripadvisor: 'https://tripadvisor.com',
      },
      footerDescription: "Pakistan's premier adventure and cultural tourism platform. Expertly guided tours to the world's most spectacular mountain landscapes and ancient civilisations.",
      footerCopyright: '© 2026 Silk Route Trails Pakistan. All rights reserved.',
      safetyInfo: 'All lead guides hold Wilderness First Responder (WFR) certifications, carry satellite phones on remote treks, and coordinate with local authorities and helicopter evacuation partners.',
      visaInfo: 'Citizens of 190+ countries are eligible for Pakistan e-Visa online. Visa on Arrival is available for 50+ nationalities. We provide official invitation letters (LOI) for all confirmed bookings.',
      termsContent: 'Bookings are confirmed upon receipt of a 25% deposit. Remaining balance is due 21 days prior to departure.',
      privacyContent: 'We collect only necessary travel and contact information to plan and operate your tour. We never sell or share your personal data with unauthorized third parties.',
      cancellationContent: 'Full refund (minus 5% admin fee) for cancellations 30+ days before departure. 50% refund for 15-29 days. Future trip credit for under 14 days.',
    });
  }

  // 4. Seed About Content
  const aboutCount = await AboutContent.countDocuments();
  if (aboutCount === 0) {
    await AboutContent.create({
      singletonKey: 'about',
      companyName: 'Silk Route Trails Pakistan',
      introduction: 'Founded in Islamabad by passionate mountaineers and cultural historians, Silk Route Trails Pakistan connects curious travellers with the authentic heart of Pakistan.',
      history: 'Over the past 12 years, we have safely guided more than 1,200 travellers from 40+ countries across the Karakoram, Himalayas, Hindu Kush, and ancient Indus Valley heritage sites.',
      mission: 'To deliver safe, transparent, and deeply memorable journeys across Pakistan while empowering local mountain communities.',
      vision: 'To position Pakistan as one of the world’s most respected and welcoming adventure and cultural travel destinations.',
      coreValues: [
        { title: 'Safety First', description: 'WFR-certified guides, satellite comms, and vetted 4x4 transport.', icon: '🛡️' },
        { title: 'Local Empowerment', description: '100% local guides, porters, and family-run guesthouses.', icon: '🤝' },
        { title: 'Transparent Pricing', description: 'Zero hidden fees with clear inclusions and flexible deposits.', icon: '💎' },
      ],
      achievements: [
        { label: 'Happy Travellers', value: '1,200+' },
        { label: 'Countries Served', value: '40+' },
        { label: 'Google Rating', value: '4.9/5' },
        { label: 'Years Experience', value: '12+' },
      ],
      teamMembers: [
        { name: 'Tariq Mahmood', role: 'Founder & Managing Director', bio: '20 years in Pakistan inbound tourism and expedition logistics.', languages: 'English, Urdu' },
        { name: 'Raheel Baig', role: 'Lead Karakoram Guide', bio: 'Born in Hunza. WFR certified mountaineer and cultural storyteller.', languages: 'English, Urdu, Burushaski' },
        { name: 'Ayesha Khan', role: 'Head of Custom Trips', bio: 'Designs bespoke family, corporate, and luxury itineraries.', languages: 'English, Urdu, French' },
      ],
      registrationInfo: 'Licensed by Pakistan Tourism Development Corporation (PTDC) & Department of Tourist Services (DTS) #4821.',
      sustainabilityCommitments: 'We strictly enforce Leave No Trace policies on all treks and contribute 2% of every booking to Gilgit-Baltistan alpine conservation.',
      status: 'published',
    });
  }

  // 5. Seed Homepage Sections
  const hpCount = await HomepageSection.countDocuments();
  if (hpCount === 0) {
    await HomepageSection.insertMany([
      {
        key: 'hero',
        sectionType: 'hero',
        title: 'Discover the Untouched Beauty of Pakistan',
        subtitle: 'From the majestic peaks of K2 to the ancient valleys of Hunza — expertly guided adventures for travellers from every corner of the world.',
        buttonText: 'Explore Tour Packages',
        buttonLink: '/pages/tours.html',
        secondaryButtonText: 'Plan Custom Trip',
        secondaryButtonLink: '/pages/plan-trip.html',
        order: 1,
        isEnabled: true,
        status: 'published',
      },
      {
        key: 'why_choose_us',
        sectionType: 'why_choose_us',
        title: 'The Silk Route Trails Difference',
        subtitle: 'We answer the questions that matter most to first-time visitors to Pakistan.',
        order: 4,
        isEnabled: true,
        status: 'published',
        items: [
          { title: 'Safety First, Always', description: 'WFR-certified guides, satellite comms on remote treks, and full evacuation protocols.', icon: '🛡️' },
          { title: 'Expert Local Guides', description: 'Born in the mountains they lead with deep cultural and alpine expertise.', icon: '🏔️' },
          { title: 'Transparent Pricing', description: 'Itemised pricing in USD, PKR, EUR or GBP with zero hidden charges.', icon: '💰' },
          { title: 'Custom Itineraries', description: 'Design your own route, dates, and comfort level with our Plan Your Trip builder.', icon: '🎯' },
          { title: 'Globally Trusted', description: '4.9/5 verified rating from travellers across 40+ countries.', icon: '🌍' },
          { title: 'Responsible Tourism', description: 'Direct support for local communities and Leave No Trace mountain ethics.', icon: '♻️' },
        ],
      },
      {
        key: 'promo_banner',
        sectionType: 'promo_banner',
        title: 'Ready to Discover Pakistan?',
        subtitle: 'Build your custom travel plan online or chat with our Islamabad team for a tailored quotation within 24 hours.',
        buttonText: 'Plan Your Custom Trip',
        buttonLink: '/pages/plan-trip.html',
        secondaryButtonText: 'Contact Us',
        secondaryButtonLink: '/pages/contact.html',
        order: 7,
        isEnabled: true,
        status: 'published',
      },
    ]);
  }

  // 6. Seed Destinations
  let destMap = {};
  const destCount = await Destination.countDocuments();
  if (destCount === 0) {
    const dests = await Destination.insertMany([
      {
        name: 'Hunza Valley',
        slug: 'hunza-valley',
        shortDescription: 'Terraced apricot orchards, turquoise Attabad Lake, and ancient Baltit & Altit forts framed by 7,000m peaks.',
        detailedDescription: 'Hunza Valley in Gilgit-Baltistan is renowned for its dramatic Karakoram scenery, hospitable communities, and accessible high-altitude viewpoints including Eagle’s Nest and Passu Cones.',
        location: 'Gilgit-Baltistan',
        region: 'Northern Pakistan',
        bestSeason: 'April – October',
        activities: ['Sightseeing', 'Cultural Walks', 'Boating', 'Photography', 'Day Hikes'],
        travelInfo: 'Accessible via Karakoram Highway from Islamabad (14–16 hrs) or 1-hour flight to Gilgit plus 2-hour drive.',
        difficulty: 'Easy',
        altitude: '2,438m',
        isFeatured: true,
        status: 'published',
      },
      {
        name: 'Skardu',
        slug: 'skardu',
        shortDescription: 'Gateway to K2, Shangrila Resort, Sheosar Lake, and the cold desert of Katpana.',
        detailedDescription: 'Surrounded by dramatic peaks of the Karakoram range, Skardu offers alpine lakes, historic forts, and serves as the starting hub for Baltoro Glacier and K2 Base Camp treks.',
        location: 'Baltistan, Gilgit-Baltistan',
        region: 'Northern Pakistan',
        bestSeason: 'May – September',
        activities: ['Trekking', 'Jeep Safari', 'Camping', 'Lake Visits'],
        travelInfo: 'Direct 1-hour scenic flights from Islamabad or road travel via Jaglot–Skardu Road.',
        difficulty: 'Moderate',
        altitude: '2,228m',
        isFeatured: true,
        status: 'published',
      },
      {
        name: 'Fairy Meadows',
        slug: 'fairy-meadows',
        shortDescription: 'Iconic alpine grassland camp facing the towering Rupal & Diamir face of Nanga Parbat (8,126m).',
        detailedDescription: 'Located at 3,300m, Fairy Meadows is one of the most photographed campsites on earth, reached by a thrilling 4x4 jeep track and a 3-hour pine forest trek.',
        location: 'Diamer District, Gilgit-Baltistan',
        region: 'Northern Pakistan',
        bestSeason: 'June – September',
        activities: ['Camping', 'Hiking', 'Photography', 'Jeep Safari'],
        travelInfo: 'Drive to Raikot Bridge on KKH, transfer to local 4x4 jeeps to Tato, then 3-hour hike.',
        difficulty: 'Moderate',
        altitude: '3,300m',
        isFeatured: true,
        status: 'published',
      },
      {
        name: 'Neelum Valley (Kashmir)',
        slug: 'neelum-valley-kashmir',
        shortDescription: 'Emerald rivers, Ratti Gali alpine lake, Arang Kel meadows, and ancient Sharda temple ruins.',
        detailedDescription: 'Stretching north-east of Muzaffarabad, Neelum Valley in Azad Kashmir offers lush pine forests, waterfalls, and serene highland villages.',
        location: 'Azad Jammu & Kashmir',
        region: 'Kashmir',
        bestSeason: 'April – October',
        activities: ['Family Tours', 'Hiking', 'Camping', 'Heritage'],
        travelInfo: '6–7 hours scenic drive from Islamabad via Muzaffarabad.',
        difficulty: 'Easy',
        altitude: '1,500m – 3,700m',
        isFeatured: true,
        status: 'published',
      },
      {
        name: 'Swat Valley',
        slug: 'swat-valley',
        shortDescription: 'Known as the Switzerland of the East — Malam Jabba, Kalam, Mahodand Lake, and Gandhara Buddhist heritage.',
        detailedDescription: 'Swat combines alpine pine valleys and glacial lakes with 2,000-year-old Gandhara archaeological sites.',
        location: 'Khyber Pakhtunkhwa',
        region: 'Northern Pakistan',
        bestSeason: 'March – October (Winter skiing Dec–Feb)',
        activities: ['Skiing', 'Family Tours', 'Lake Boating', 'Heritage'],
        travelInfo: '4 hours from Islamabad via Swat Motorway.',
        difficulty: 'Easy',
        altitude: '980m – 2,800m',
        isFeatured: false,
        status: 'published',
      },
      {
        name: 'Chitral & Kalash Valleys',
        slug: 'chitral-kalash',
        shortDescription: 'Home to the ancient Kalash culture, vibrant seasonal festivals, and Tirich Mir (7,708m).',
        detailedDescription: 'Tucked in the Hindu Kush, Chitral and the three Kalash valleys (Bumburet, Rumbur, Birir) preserve unique traditions, wooden architecture, and mountain passes.',
        location: 'Lower Chitral, Khyber Pakhtunkhwa',
        region: 'Northern Pakistan',
        bestSeason: 'May – October',
        activities: ['Cultural Immersion', 'Festivals', 'Trekking', 'Jeep Safari'],
        travelInfo: 'Drive via Lowari Tunnel from Islamabad (9–10 hrs) or domestic flight.',
        difficulty: 'Moderate',
        altitude: '1,500m – 3,700m',
        isFeatured: true,
        status: 'published',
      },
      {
        name: 'Naran & Kaghan',
        slug: 'naran-kaghan',
        shortDescription: 'Saif-ul-Malook Lake, Lulusar Lake, and the dramatic 4,173m Babusar Top pass.',
        detailedDescription: 'Pakistan’s most accessible alpine summer retreat, linking Hazara to Gilgit-Baltistan via Babusar Pass.',
        location: 'Mansehra District, KP',
        region: 'Northern Pakistan',
        bestSeason: 'May – September',
        activities: ['Jeep Safari', 'Lake Visits', 'Family Tours', 'Rafting'],
        travelInfo: '5–6 hours drive from Islamabad via Hazara Motorway.',
        difficulty: 'Easy',
        altitude: '2,409m – 4,173m',
        isFeatured: false,
        status: 'published',
      },
      {
        name: 'Deosai National Park',
        slug: 'deosai-plains',
        shortDescription: 'The Land of Giants — second-highest plateau in the world at 4,114m, home to Himalayan brown bears.',
        detailedDescription: 'A vast wildflower plateau stretching between Skardu and Astore, dotted with glacial streams and Sheosar Lake.',
        location: 'Skardu / Astore, GB',
        region: 'Northern Pakistan',
        bestSeason: 'July – September',
        activities: ['Wildlife Safari', 'Camping', 'Photography', 'Jeep Safari'],
        travelInfo: '2–3 hours 4x4 drive from Skardu or Astore.',
        difficulty: 'Moderate',
        altitude: '4,114m',
        isFeatured: false,
        status: 'published',
      },
      {
        name: 'Gilgit',
        slug: 'gilgit',
        shortDescription: 'Historic Silk Road crossroads, Kargah Buddha rock carving, and gateway to Naltar Valley.',
        detailedDescription: 'The administrative heart of Gilgit-Baltistan, connecting the Karakoram, Himalayan, and Hindu Kush ranges.',
        location: 'Gilgit-Baltistan',
        region: 'Northern Pakistan',
        bestSeason: 'April – October',
        activities: ['Heritage', 'Naltar Lakes', 'Bazaar Walks'],
        travelInfo: '1-hour flight from Islamabad or drive via Karakoram Highway.',
        difficulty: 'Easy',
        altitude: '1,500m',
        isFeatured: false,
        status: 'published',
      },
      {
        name: 'Khunjerab Pass',
        slug: 'khunjerab-pass',
        shortDescription: 'The highest paved international border crossing in the world at 4,693m between Pakistan and China.',
        detailedDescription: 'Part of Khunjerab National Park, home to Marco Polo sheep, snow leopards, and dramatic high-altitude passes.',
        location: 'Upper Hunza, GB',
        region: 'Northern Pakistan',
        bestSeason: 'May – October',
        activities: ['High-Altitude Drive', 'Wildlife Spotting', 'Photography'],
        travelInfo: '3.5 hours drive north of Karimabad, Hunza along the Karakoram Highway.',
        difficulty: 'Easy',
        altitude: '4,693m',
        permitsRequired: 'National Park Entry Ticket',
        isFeatured: false,
        status: 'published',
      },
    ]);
    dests.forEach((d) => { destMap[d.slug] = d; });
  } else {
    const existing = await Destination.find({});
    existing.forEach((d) => { destMap[d.slug] = d; });
  }

  // 7. Seed Tour Packages
  const pkgCount = await TourPackage.countDocuments();
  if (pkgCount === 0) {
    await TourPackage.insertMany([
      {
        title: 'Hunza Valley Explorer — 7 Days',
        slug: 'hunza-valley-explorer-7-days',
        destinationId: destMap['hunza-valley']?._id,
        destinationName: 'Hunza Valley',
        shortDescription: 'Explore Karimabad, Attabad Lake, Khunjerab Pass, Baltit Fort and Rakaposhi viewpoint with an expert local guide.',
        fullDescription: 'A comprehensive 7-day journey along the legendary Karakoram Highway into Upper and Central Hunza. Designed for families, couples, and international cultural travellers.',
        duration: '7 Days / 6 Nights',
        durationDays: 7,
        startingPrice: 680,
        currency: 'USD',
        category: 'Cultural & Scenic',
        travelType: 'Group & Private',
        difficulty: 'Easy',
        minParticipants: 2,
        maxParticipants: 12,
        includedServices: ['Private AC Transport', '6 Nights 3-Star/Boutique Hotels', 'Daily Breakfast & Dinner', 'English-speaking Local Guide', 'Attabad Lake Boat Ride', 'Fort Entry Tickets'],
        excludedServices: ['International Flights', 'Lunches', 'Personal Insurance', 'Tips'],
        accommodationDetails: 'Handpicked mountain-view hotels in Besham/Chilas, Karimabad, and Islamabad.',
        transportationDetails: 'Toyota Prado / Coaster depending on group size with experienced mountain driver.',
        guideInfo: 'WFR-certified Hunza native guide.',
        itineraryDays: [
          { dayNumber: 1, title: 'Islamabad to Naran / Besham', description: 'Morning departure from Islamabad via Hazara Motorway. Scenic stops along Kunhar River.', meals: 'Dinner', accommodation: 'Hotel in Naran/Besham' },
          { dayNumber: 2, title: 'Naran to Hunza (Karimabad)', description: 'Cross Babusar Pass (4,173m) or KKH, stop at Nanga Parbat & 3 Mountain Ranges junction, arrive in Hunza.', meals: 'Breakfast, Dinner', accommodation: 'Karimabad Hotel' },
          { dayNumber: 3, title: 'Explore Hunza — Baltit & Altit Forts', description: 'Guided tour of 700-year-old Baltit Fort, Altit Fort, and sunset at Duikar Eagle’s Nest.', meals: 'Breakfast, Dinner', accommodation: 'Karimabad Hotel' },
          { dayNumber: 4, title: 'Attabad Lake & Passu Cones', description: 'Turquoise boat ride at Attabad Lake, Hussaini Suspension Bridge, and Passu Glacier viewpoint.', meals: 'Breakfast, Dinner', accommodation: 'Passu / Karimabad' },
          { dayNumber: 5, title: 'Khunjerab Pass Excursion', description: 'Drive through Khunjerab National Park to the Pakistan-China border at 4,693m.', meals: 'Breakfast, Dinner', accommodation: 'Karimabad Hotel' },
          { dayNumber: 6, title: 'Return Journey to Naran / Chilas', description: 'Begin scenic return journey with stops at Rakaposhi Viewpoint.', meals: 'Breakfast, Dinner', accommodation: 'Naran / Chilas Hotel' },
          { dayNumber: 7, title: 'Arrival in Islamabad', description: 'Drive back to Islamabad for airport transfer or hotel drop-off.', meals: 'Breakfast', accommodation: 'None' },
        ],
        departureDates: [
          { startDate: new Date('2027-05-10'), endDate: new Date('2027-05-16'), totalSpots: 12, bookedSpots: 3, status: 'open' },
          { startDate: new Date('2027-06-07'), endDate: new Date('2027-06-13'), totalSpots: 12, bookedSpots: 9, status: 'limited' },
        ],
        termsAndConditions: '25% deposit required to confirm. Free cancellation 30 days before departure.',
        isFeatured: true,
        isPopular: true,
        status: 'published',
      },
      {
        title: 'K2 Base Camp Trek — 14 Days',
        slug: 'k2-base-camp-trek-14-days',
        destinationId: destMap['skardu']?._id,
        destinationName: 'Skardu & K2 Region',
        shortDescription: 'Trek the legendary Baltoro Glacier to Concordia and K2 Base Camp (5,150m) with full expedition support.',
        fullDescription: 'The ultimate alpine trek in the Karakoram. Walk alongside granite spires like Trango Towers to Concordia — the Throne Room of the Mountain Gods.',
        duration: '14 Days / 13 Nights',
        durationDays: 14,
        startingPrice: 2400,
        currency: 'USD',
        category: 'Trekking & Expedition',
        travelType: 'Adventure Trek',
        difficulty: 'Strenuous',
        minParticipants: 2,
        maxParticipants: 8,
        includedServices: ['All Camping Gear & Dining Tent', 'Licensed High-Altitude Guide & Porters', 'All Meals on Trek', 'CKNP Permits & Fees', 'Satellite Phone & First Aid', 'Skardu Hotels & Jeeps'],
        excludedServices: ['International Flights', 'Personal Trekking Gear', 'Helicopter Evacuation Insurance'],
        accommodationDetails: 'Hotels in Islamabad & Skardu; 4-season expedition tents on the Baltoro Glacier.',
        transportationDetails: 'Domestic flight/road to Skardu, 4x4 jeeps to Askole.',
        guideInfo: 'Certified Karakoram High-Altitude Trekking Leader.',
        itineraryDays: [
          { dayNumber: 1, title: 'Arrival in Islamabad & Briefing', description: 'Gear check and permit verification.', meals: 'Dinner', accommodation: 'Islamabad Hotel' },
          { dayNumber: 2, title: 'Fly or Drive to Skardu', description: 'Scenic flight over Nanga Parbat to Skardu.', meals: 'Breakfast, Dinner', accommodation: 'Skardu Hotel' },
          { dayNumber: 3, title: 'Jeep to Askole', description: 'Drive through Shigar Valley to the last village of Baltistan.', meals: 'All Meals', accommodation: 'Camp' },
          { dayNumber: 4, title: 'Trek to Jhula & Paiju', description: 'Follow the Braldu River to Paiju camp facing Baltoro Glacier.', meals: 'All Meals', accommodation: 'Camp' },
          { dayNumber: 5, title: 'Baltoro Glacier to Concordia & K2 BC', description: 'Multi-day glacier trek reaching Concordia (4,650m) and K2 Base Camp (5,150m), returning via Askole to Islamabad.', meals: 'All Meals', accommodation: 'Camp / Hotel' },
        ],
        departureDates: [
          { startDate: new Date('2027-07-01'), endDate: new Date('2027-07-14'), totalSpots: 8, bookedSpots: 4, status: 'open' },
        ],
        isFeatured: true,
        isPopular: true,
        status: 'published',
      },
      {
        title: 'Fairy Meadows & Nanga Parbat — 5 Days',
        slug: 'fairy-meadows-nanga-parbat-5-days',
        destinationId: destMap['fairy-meadows']?._id,
        destinationName: 'Fairy Meadows',
        shortDescription: 'Camp under the stars at 3,300m with unforgettable views of Nanga Parbat and Beyal Camp.',
        fullDescription: 'Experience the dramatic Raikot jeep track, pine forest trek, and sunrise over the ninth highest mountain in the world.',
        duration: '5 Days / 4 Nights',
        durationDays: 5,
        startingPrice: 420,
        currency: 'USD',
        category: 'Adventure & Camping',
        travelType: 'Group & Family',
        difficulty: 'Moderate',
        minParticipants: 2,
        maxParticipants: 15,
        includedServices: ['Islamabad Transport', 'Raikot–Tato 4x4 Jeep', 'Wooden Cottages / Tents', 'Breakfast & Dinner', 'Local Guide'],
        excludedServices: ['Personal Horse/Porter Hire', 'Lunches'],
        itineraryDays: [
          { dayNumber: 1, title: 'Islamabad to Chilas / Raikot', description: 'Scenic drive along the Indus River.', meals: 'Dinner', accommodation: 'Hotel' },
          { dayNumber: 2, title: 'Jeep to Tato & Trek to Fairy Meadows', description: 'Thrilling jeep ride and 3-hour trek to 3,300m alpine meadows.', meals: 'Breakfast, Dinner', accommodation: 'Wooden Hut' },
          { dayNumber: 3, title: 'Beyal Camp & Nanga Parbat Viewpoint', description: 'Day hike to Beyal Camp overlooking the Raikot Glacier.', meals: 'Breakfast, Dinner', accommodation: 'Wooden Hut' },
          { dayNumber: 4, title: 'Trek down & Drive to Naran/Besham', description: 'Morning descent and return drive.', meals: 'Breakfast, Dinner', accommodation: 'Hotel' },
          { dayNumber: 5, title: 'Return to Islamabad', description: 'Afternoon arrival in Islamabad.', meals: 'Breakfast', accommodation: 'None' },
        ],
        isFeatured: true,
        isPopular: true,
        status: 'published',
      },
      {
        title: 'Swat & Malam Jabba Weekend Escape — 3 Days',
        slug: 'swat-malam-jabba-3-days',
        destinationId: destMap['swat-valley']?._id,
        destinationName: 'Swat Valley',
        shortDescription: 'Quick 3-day mountain getaway to Malam Jabba ski resort, Mingora, and Fizagat.',
        fullDescription: 'Ideal for families, corporate groups, and weekend travellers looking for pine forests, chairlifts, and riverside relaxation.',
        duration: '3 Days / 2 Nights',
        durationDays: 3,
        startingPrice: 195,
        currency: 'USD',
        category: 'Family & Weekend',
        travelType: 'Weekend Tour',
        difficulty: 'Easy',
        minParticipants: 2,
        maxParticipants: 20,
        includedServices: ['AC Transport from Islamabad', '2 Nights Hotel', 'Daily Breakfast', 'Tour Guide'],
        excludedServices: ['Chairlift/Zipline Tickets', 'Lunches & Dinners'],
        itineraryDays: [
          { dayNumber: 1, title: 'Islamabad to Swat', description: 'Drive via Swat Motorway, visit White Palace Marghazar.', meals: 'None', accommodation: 'Swat Hotel' },
          { dayNumber: 2, title: 'Malam Jabba Excursion', description: 'Full day at Malam Jabba resort for chairlift and mountain views.', meals: 'Breakfast', accommodation: 'Swat Hotel' },
          { dayNumber: 3, title: 'Return to Islamabad', description: 'Visit Swat Museum and drive back.', meals: 'Breakfast', accommodation: 'None' },
        ],
        isFeatured: false,
        isPopular: true,
        status: 'published',
      },
    ]);
  }

  // 8. Seed Travel Services
  const svcCount = await Service.countDocuments();
  if (svcCount === 0) {
    await Service.insertMany([
      { name: 'Hotel Reservations', slug: 'hotel-reservations', category: 'Accommodation', description: 'Curated partner hotels, alpine lodges, and boutique resorts across Northern Pakistan and major cities.', pricingType: 'inquiry', availability: true, status: 'published' },
      { name: 'Private 4x4 & Coaster Transport', slug: 'private-transport', category: 'Transportation', description: 'Toyota Prado, Land Cruiser, Grand Cabin, and Coaster rentals with licensed mountain drivers.', pricingType: 'inquiry', availability: true, status: 'published' },
      { name: 'Jeep Safaris (Deosai & Fairy Meadows)', slug: 'jeep-safaris', category: 'Adventure', description: 'Experienced local 4x4 jeep expeditions across Deosai Plains, Raikot, and Shandur Pass.', price: 120, currency: 'USD', pricingType: 'fixed', availability: true, status: 'published' },
      { name: 'Domestic Flight & Visa Assistance', slug: 'flight-visa-assistance', category: 'Travel Support', description: 'Letter of Invitation (LOI) for Pakistan e-Visa and domestic flight coordination to Gilgit, Skardu, and Chitral.', pricingType: 'inquiry', availability: true, status: 'published' },
      { name: 'Guided Trekking & Camping', slug: 'guided-trekking-camping', category: 'Adventure', description: 'Complete trekking logistics including porters, cooks, expedition tents, and satellite comms.', pricingType: 'inquiry', availability: true, status: 'published' },
      { name: 'Corporate & Family Custom Tours', slug: 'corporate-family-tours', category: 'Custom Travel', description: 'Tailored retreats, team-building expeditions, and multi-generation family holidays.', pricingType: 'inquiry', availability: true, status: 'published' },
    ]);
  }

  // 9. Seed Reviews, FAQs, Blog & Gallery
  if ((await Review.countDocuments()) === 0) {
    await Review.insertMany([
      { customerName: 'Sophie Müller', customerCountry: 'Germany', tourName: 'Hunza Valley Explorer', rating: 5, comment: 'Absolutely life-changing. Our guide Raheel was incredible — knowledgeable, safe and always smiling.', platform: 'Google', status: 'approved', isVerifiedTestimonial: true },
      { customerName: 'James Thornton', customerCountry: 'United Kingdom', tourName: 'K2 Base Camp Trek', rating: 5, comment: 'The team’s professionalism and safety standards on the Baltoro Glacier were exceptional.', platform: 'TripAdvisor', status: 'approved', isVerifiedTestimonial: true },
      { customerName: 'Ayaan Al-Rashidi', customerCountry: 'UAE', tourName: 'Fairy Meadows Family', rating: 5, comment: 'Best family holiday we have ever had. Everything was handled smoothly from Islamabad.', platform: 'Google', status: 'approved', isVerifiedTestimonial: true },
    ]);
  }

  if ((await Faq.countDocuments()) === 0) {
    await Faq.insertMany([
      { question: 'Is Pakistan safe for international tourists?', answer: 'Yes — Northern Pakistan and major tourist corridors are welcoming and safe. We monitor advisories daily and provide certified local guides.', category: 'Safety', order: 1, isPublished: true },
      { question: 'How do custom trip requests work?', answer: 'Submit your preferred destinations, dates, and budget via our Plan Your Trip page. Our team reviews availability and sends a customized quotation for your approval.', category: 'Booking', order: 2, isPublished: true },
      { question: 'Do I need a visa to visit Pakistan?', answer: 'Most nationalities can apply online for a Pakistan e-Visa. We provide supporting invitation letters for confirmed bookings.', category: 'Visas', order: 3, isPublished: true },
    ]);
  }

  if ((await BlogCategory.countDocuments()) === 0) {
    const cat = await BlogCategory.create({ name: 'Travel Guides', slug: 'travel-guides', description: 'Practical guides for travelling across Pakistan.' });
    await BlogPost.create([
      {
        title: 'Best Time to Visit Hunza Valley: Season-by-Season Guide',
        slug: 'best-time-to-visit-hunza-valley',
        categoryId: cat._id,
        categoryName: cat.name,
        tags: ['Hunza', 'Seasons', 'Planning'],
        excerpt: 'From cherry blossoms in April to golden autumn foliage in October — discover when to visit Hunza.',
        content: 'Hunza transforms dramatically with every season. Spring (April) brings apricot and cherry blossoms. Summer (June–August) opens high passes like Khunjerab and Babusar. Autumn (October) paints the valley in gold and crimson.',
        authorName: 'Tariq Mahmood',
        status: 'published',
        publishedAt: new Date(),
      },
      {
        title: 'Pakistan e-Visa & Permit Guide for International Travellers',
        slug: 'pakistan-evisa-permit-guide',
        categoryId: cat._id,
        categoryName: cat.name,
        tags: ['Visa', 'Permits', 'International'],
        excerpt: 'Everything you need to know about applying for a Pakistan tourist e-Visa and trekking permits.',
        content: 'Most travellers can apply online via the official Pakistan e-Visa portal. For restricted high-altitude trekking zones like K2 Base Camp, a trekking permit and licensed guide are arranged by our team.',
        authorName: 'Ayesha Khan',
        status: 'published',
        publishedAt: new Date(),
      },
    ]);
  }

  if ((await GalleryItem.countDocuments()) === 0) {
    await GalleryItem.insertMany([
      { title: 'Attabad Lake Morning', description: 'Turquoise glacial waters in Gojal, Upper Hunza', category: 'Hunza', mediaType: 'image', url: 'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?w=1200&q=80', order: 1, isPublished: true },
      { title: 'Karakoram Peaks at Dusk', description: 'Dramatic granite spires above Skardu', category: 'Skardu', mediaType: 'image', url: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80', order: 2, isPublished: true },
      { title: 'Alpine Meadow Camp', description: 'Evening light over Nanga Parbat', category: 'Fairy Meadows', mediaType: 'image', url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&q=80', order: 3, isPublished: true },
    ]);
  }

  console.log('Database seed check complete.');
}

module.exports = { seedDatabase };
