import { PrismaClient } from "@prisma/client";

// Sample data uses NEXT_PUBLIC_COMPANY_EMAIL_DOMAIN so it matches whatever
// domain is configured in .env (defaults to kengen.co.ke for this fork).
const DOMAIN = process.env.NEXT_PUBLIC_COMPANY_EMAIL_DOMAIN ?? "kengen.co.ke";

const prisma = new PrismaClient();

// Helper for celebration seed data -- builds a Date for a given month/day
// (1-indexed month) in a given year, so birthdays/anniversaries are easy to
// place relative to "today" without fiddling with Date math inline.
function onDate(year: number, month: number, day: number) {
  return new Date(year, month - 1, day);
}

async function main() {
  const today = new Date();
  // Clear anything that isn't upserted, so this script is safe to re-run
  // (e.g. after a previous run failed partway through).
  await prisma.notification.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.like.deleteMany();
  await prisma.savedPost.deleteMany();
  await prisma.groupMember.deleteMany();
  // These all reference Post (directly or via Poll), so they have to be
  // cleared before post.deleteMany() runs or that call hits a foreign key
  // constraint.
  await prisma.pollVote.deleteMany();
  await prisma.pollOption.deleteMany();
  await prisma.poll.deleteMany();
  await prisma.post.deleteMany();
  await prisma.story.deleteMany();
  await prisma.article.deleteMany();
  await prisma.eventAttendee.deleteMany();
  await prisma.event.deleteMany();
  await prisma.ideaVote.deleteMany();
  await prisma.idea.deleteMany();
  await prisma.courseCompletion.deleteMany();
  await prisma.courseCertificate.deleteMany();
  await prisma.course.deleteMany();
  await prisma.document.deleteMany();

  // Shilton's birthday is pinned to today so the Celebrations feature has
  // something to show the very first time this is seeded and viewed.
  const shiltonBirthday = onDate(1992, today.getMonth() + 1, today.getDate());

  const shilton = await prisma.user.upsert({
    where: { email: `shilton@${DOMAIN}` },
    update: { isAdmin: true, dateOfBirth: shiltonBirthday, gender: "male" },
    create: {
      email: `shilton@${DOMAIN}`,
      name: "Shilton Musungu",
      title: "Systems Engineer",
      team: "IT & Digital Services",
      bio: "Keeping the plant monitoring dashboards and internal tools running.",
      avatarInitials: "SM",
      staffNumber: "KG-20567",
      station: "Head Office - Nairobi",
      phone: "+254 700 111222",
      skills: "Node.js, Next.js, SCADA dashboards, Internal tools",
      certifications: "AWS Certified Cloud Practitioner",
      isAdmin: true,
      dateOfBirth: shiltonBirthday,
      hireDate: onDate(2021, 3, 15),
      gender: "male",
    },
  });

  // Wanjiru's hire-date anniversary is also pinned to today, alongside
  // Shilton's birthday, so both halves of the Celebrations feature show
  // something on first load.
  const wanjiruAnniversary = onDate(2016, today.getMonth() + 1, today.getDate());

  const wanjiru = await prisma.user.upsert({
    where: { email: `wanjiru@${DOMAIN}` },
    update: { hireDate: wanjiruAnniversary, gender: "female" },
    create: {
      email: `wanjiru@${DOMAIN}`,
      name: "Wanjiru Kamau",
      title: "Senior Geothermal Engineer",
      team: "Geothermal Development",
      avatarInitials: "WK",
      staffNumber: "KG-15678",
      station: "Olkaria",
      phone: "+254 722 333444",
      skills: "Geothermal well testing, Reservoir engineering, SCADA",
      certifications: "Certified Geothermal Engineer",
      dateOfBirth: onDate(1989, 4, 22),
      hireDate: wanjiruAnniversary,
      gender: "female",
    },
  });

  const otieno = await prisma.user.upsert({
    where: { email: `otieno@${DOMAIN}` },
    update: { gender: "male" },
    create: {
      email: `otieno@${DOMAIN}`,
      name: "Brian Otieno",
      title: "Plant Manager",
      team: "Hydro Power Operations",
      avatarInitials: "BO",
      staffNumber: "KG-10234",
      station: "Kindaruma",
      phone: "+254 733 555666",
      skills: "Hydro turbine operations, Team leadership, SCADA",
      certifications: "Certified Plant Manager",
      dateOfBirth: onDate(1980, 11, 3),
      hireDate: onDate(2009, 6, 1),
      gender: "male",
    },
  });

  const achieng = await prisma.user.upsert({
    where: { email: `achieng@${DOMAIN}` },
    update: { gender: "female" },
    create: {
      email: `achieng@${DOMAIN}`,
      name: "Faith Achieng",
      title: "HSE Officer",
      team: "Health, Safety & Environment",
      avatarInitials: "FA",
      staffNumber: "KG-18890",
      station: "Olkaria",
      phone: "+254 744 777888",
      skills: "Incident investigation, Risk assessment, PPE compliance auditing",
      certifications: "NEBOSH International General Certificate",
      supervisorId: otieno.id,
      dateOfBirth: onDate(1993, 8, 9),
      hireDate: onDate(2018, 2, 12),
      gender: "female",
    },
  });

  // Additional employees purely to make the directory and post authorship
  // feel like a real company rather than four people.
  const moreEmployeesData = [
    { key: "kevin", name: "Kevin Mwangi", title: "Mechanical Engineer", team: "Mechanical", station: "Kipevu", initials: "KM", staff: "KG-20101", skills: "Rotating equipment, Vibration analysis", dob: onDate(1991, 1, 14), hire: onDate(2015, 5, 4), gender: "male" },
    { key: "grace", name: "Grace Njeri", title: "Electrical Engineer", team: "Electrical", station: "Olkaria", initials: "GN", staff: "KG-20102", skills: "Protection systems, Switchgear", dob: onDate(1994, 2, 27), hire: onDate(2019, 9, 16), gender: "female" },
    { key: "peter", name: "Peter Kiptoo", title: "Civil Engineer", team: "Civil", station: "Turkwel", initials: "PK", staff: "KG-20103", skills: "Dam safety, Structural inspection", dob: onDate(1987, 3, 30), hire: onDate(2012, 1, 9), gender: "male" },
    { key: "susan", name: "Susan Wambui", title: "Finance Analyst", team: "Finance", station: "Head Office - Nairobi", initials: "SW", staff: "KG-20104", skills: "Financial reporting, Budgeting", dob: onDate(1990, 5, 6), hire: onDate(2017, 7, 3), gender: "female" },
    { key: "jmutua", name: "James Mutua", title: "Procurement Officer", team: "Procurement", station: "Head Office - Nairobi", initials: "JM", staff: "KG-20105", skills: "Tendering, Vendor management", dob: onDate(1985, 6, 18), hire: onDate(2010, 4, 21), gender: "male" },
    { key: "alice", name: "Alice Chebet", title: "HR Business Partner", team: "Human Resources", station: "Head Office - Nairobi", initials: "AC", staff: "KG-20106", skills: "Employee relations, Talent development", dob: onDate(1992, 7, 11), hire: onDate(2020, 2, 17), gender: "female" },
    { key: "domondi", name: "David Omondi", title: "Legal Counsel", team: "Legal", station: "Head Office - Nairobi", initials: "DO", staff: "KG-20107", skills: "Contract law, Regulatory compliance", dob: onDate(1983, 9, 25), hire: onDate(2008, 10, 6), gender: "male" },
    { key: "mercy", name: "Mercy Wanjala", title: "Security Officer", team: "Security", station: "Kiambere", initials: "MW", staff: "KG-20108", skills: "Site security, Incident response", dob: onDate(1988, 10, 2), hire: onDate(2014, 11, 24), gender: "female" },
    { key: "dkimani", name: "Daniel Kimani", title: "Operations Supervisor", team: "Operations", station: "Sondu Miriu", initials: "DK", staff: "KG-20109", skills: "Shift operations, Load dispatch", dob: onDate(1986, 11, 19), hire: onDate(2011, 3, 28), gender: "male" },
    { key: "ruth", name: "Ruth Auma", title: "Generation Engineer", team: "Generation", station: "Seven Forks", initials: "RA", staff: "KG-20110", skills: "Generation planning, SCADA", dob: onDate(1995, 12, 8), hire: onDate(2021, 8, 14), gender: "female" },
    { key: "samuel", name: "Samuel Njoroge", title: "ICT Support Engineer", team: "ICT", station: "Gitaru", initials: "SN", staff: "KG-20111", skills: "Network administration, IT support", dob: onDate(1996, 1, 31), hire: onDate(2022, 5, 30), gender: "male" },
    { key: "lucy", name: "Lucy Chepkoech", title: "Graduate Trainee", team: "Generation", station: "Masinga", initials: "LC", staff: "KG-20112", skills: "Power systems, Data analysis", dob: onDate(1999, 4, 5), hire: onDate(2024, 1, 8), gender: "female" },

    // Test accounts covering common KenGen job families and their seniority
    // ladder (Officer -> Senior -> Principal), plus the Craftsman
    // specializations (Mechanical/Electrical/Automotive) under the
    // Technician family. All sign in the same passwordless way as every
    // other seeded account: their @<domain> email, no password, at /signin.
    { key: "fnzomo", name: "Faith Nzomo", title: "Human Resource Officer", team: "Human Resources", station: "Head Office - Nairobi", initials: "FN", staff: "KG-20113", skills: "Employee records, HR support", dob: onDate(1993, 4, 12), hire: onDate(2020, 6, 1), gender: "female" },
    { key: "emwikali", name: "Elizabeth Mwikali", title: "Senior Human Resource Officer", team: "Human Resources", station: "Head Office - Nairobi", initials: "EM", staff: "KG-20114", skills: "Employee relations, HR policy", dob: onDate(1988, 9, 22), hire: onDate(2013, 3, 15), gender: "female" },
    { key: "bkiprotich", name: "Brian Kiprotich", title: "ICT Officer", team: "ICT", station: "Head Office - Nairobi", initials: "BK", staff: "KG-20115", skills: "Helpdesk support, Network troubleshooting", dob: onDate(1995, 2, 3), hire: onDate(2021, 7, 19), gender: "male" },
    { key: "jadhiambo", name: "Josephine Adhiambo", title: "Principal ICT Officer", team: "ICT", station: "Head Office - Nairobi", initials: "JA", staff: "KG-20116", skills: "IT infrastructure, Systems administration", dob: onDate(1984, 11, 5), hire: onDate(2009, 8, 3), gender: "female" },
    { key: "cbarasa", name: "Collins Barasa", title: "Engineer", team: "Mechanical", station: "Olkaria", initials: "CB", staff: "KG-20117", skills: "Plant engineering, Technical design", dob: onDate(1993, 6, 17), hire: onDate(2019, 2, 11), gender: "male" },
    { key: "nchepngeno", name: "Nancy Chepngeno", title: "Senior Engineer", team: "Electrical", station: "Kiambere", initials: "NC", staff: "KG-20118", skills: "Electrical systems, Engineering design review", dob: onDate(1987, 1, 29), hire: onDate(2012, 9, 24), gender: "female" },
    { key: "mwafula", name: "Moses Wafula", title: "Technician", team: "Instrumentation", station: "Olkaria", initials: "MW", staff: "KG-20119", skills: "Instrumentation, Control systems maintenance", dob: onDate(1994, 10, 8), hire: onDate(2018, 4, 16), gender: "male" },
    { key: "dotieno", name: "Dennis Otieno", title: "Craftsman Mechanical", team: "Mechanical", station: "Kindaruma", initials: "DO", staff: "KG-20120", skills: "Mechanical fitting, Turbine maintenance", dob: onDate(1990, 3, 14), hire: onDate(2015, 10, 5), gender: "male" },
    { key: "ewangui", name: "Esther Wangui", title: "Craftsman Electrical", team: "Electrical", station: "Turkwel", initials: "EW", staff: "KG-20121", skills: "Electrical wiring, Switchgear maintenance", dob: onDate(1992, 8, 19), hire: onDate(2017, 5, 22), gender: "female" },
    { key: "pmwangangi", name: "Patrick Mwangangi", title: "Craftsman Automotive", team: "Fleet & Transport", station: "Head Office - Nairobi", initials: "PM", staff: "KG-20122", skills: "Vehicle repair, Engine diagnostics", dob: onDate(1989, 12, 1), hire: onDate(2014, 6, 9), gender: "male" },
    { key: "vkamau", name: "Vincent Kamau", title: "Senior Craftsman Mechanical", team: "Mechanical", station: "Gitaru", initials: "VK", staff: "KG-20123", skills: "Rotating equipment overhaul, Team supervision", dob: onDate(1985, 5, 27), hire: onDate(2010, 11, 16), gender: "male" },
    { key: "snafula", name: "Sarah Nafula", title: "Finance Officer", team: "Finance", station: "Head Office - Nairobi", initials: "SN", staff: "KG-20124", skills: "Accounts payable, Financial reporting", dob: onDate(1996, 3, 8), hire: onDate(2022, 1, 24), gender: "female" },
    { key: "motiende", name: "Michael Otiende", title: "Senior Finance Officer", team: "Finance", station: "Head Office - Nairobi", initials: "MO", staff: "KG-20125", skills: "Budgeting, Financial analysis", dob: onDate(1989, 7, 15), hire: onDate(2014, 4, 2), gender: "male" },
    { key: "awairimu", name: "Agnes Wairimu", title: "Principal Finance Officer", team: "Finance", station: "Head Office - Nairobi", initials: "AW", staff: "KG-20126", skills: "Financial planning, Audit coordination", dob: onDate(1982, 10, 30), hire: onDate(2007, 9, 11), gender: "female" },
    { key: "jkilonzo", name: "Joseph Kilonzo", title: "Transport Officer", team: "Fleet & Transport", station: "Head Office - Nairobi", initials: "JK", staff: "KG-20127", skills: "Fleet scheduling, Logistics coordination", dob: onDate(1991, 2, 26), hire: onDate(2016, 8, 8), gender: "male" },
    { key: "bauma", name: "Beatrice Auma", title: "Senior Transport Officer", team: "Fleet & Transport", station: "Masinga", initials: "BA", staff: "KG-20128", skills: "Fleet management, Route optimization", dob: onDate(1986, 12, 13), hire: onDate(2011, 5, 19), gender: "female" },
    { key: "fonyango", name: "Felix Onyango", title: "Supply Chain Officer", team: "Procurement", station: "Head Office - Nairobi", initials: "FO", staff: "KG-20129", skills: "Procurement, Inventory management", dob: onDate(1994, 4, 9), hire: onDate(2019, 10, 14), gender: "male" },
    { key: "wjepkosgei", name: "Winnie Jepkosgei", title: "Senior Supply Chain Officer", team: "Procurement", station: "Head Office - Nairobi", initials: "WJ", staff: "KG-20130", skills: "Vendor management, Contract negotiation", dob: onDate(1988, 6, 21), hire: onDate(2013, 12, 2), gender: "female" },
  ];

  const moreEmployees: Record<string, Awaited<ReturnType<typeof prisma.user.upsert>>> = {};
  for (const emp of moreEmployeesData) {
    moreEmployees[emp.key] = await prisma.user.upsert({
      where: { email: `${emp.key}@${DOMAIN}` },
      update: { dateOfBirth: emp.dob, hireDate: emp.hire, gender: emp.gender },
      create: {
        email: `${emp.key}@${DOMAIN}`,
        name: emp.name,
        title: emp.title,
        team: emp.team,
        station: emp.station,
        avatarInitials: emp.initials,
        staffNumber: emp.staff,
        skills: emp.skills,
        dateOfBirth: emp.dob,
        hireDate: emp.hire,
        gender: emp.gender,
      },
    });
  }

  // NOTE: KenGen Connect's Group model is now reserved for admin-created
  // affinity groups only (Y-GEN, Blue/Pink Energy, and similar) -- per
  // explicit request, the generic department/power-station/interest-club
  // "communities" taxonomy that used to auto-populate the Groups page has
  // been removed. The name arrays below (departmentNames/stationNames/
  // interestNames) are kept purely to fill in station/department/interest
  // names inside the bulk sample-post text below -- they no longer back
  // real Group rows or a groupId on those posts.
  const departmentNames = [
    "Operations",
    "Generation",
    "Mechanical",
    "Electrical",
    "Civil",
    "Finance",
    "Procurement",
    "ICT",
    "Human Resources",
    "Legal",
    "Security",
    "Health & Safety",
    "Fleet & Transport",
  ];

  const stationNames = [
    "Olkaria",
    "Kipevu",
    "Turkwel",
    "Sondu Miriu",
    "Seven Forks",
    "Kiambere",
    "Gitaru",
    "Kindaruma",
    "Masinga",
  ];

  const interestNames = [
    "Football Club",
    "Cycling Club",
    "Hiking",
    "Choir",
    "Photography",
    "Wellness Club",
    "Women in Engineering",
    "Graduate Trainees",
    "CSR Volunteers",
  ];

  // -----------------------------------------------------------------------
  // Affinity groups -- admin-created, age/gender-restricted, with a leader
  // assigned by the admin (never self-appointed). Y-GEN is "under 33";
  // Blue/Pink Energy are gender-restricted. Members below are chosen to
  // actually satisfy each group's eligibility so the demo data is coherent.
  // -----------------------------------------------------------------------
  const yGen = await prisma.group.upsert({
    where: { id: "affinity-y-gen" },
    update: { maxAge: 33, createdById: shilton.id },
    create: {
      id: "affinity-y-gen",
      name: "Y-GEN",
      kind: "affinity",
      description: "Community for KenGen employees aged under 33 -- networking, mentorship, and events for our younger workforce.",
      isPublic: true,
      maxAge: 33,
      createdById: shilton.id,
    },
  });

  const blueEnergy = await prisma.group.upsert({
    where: { id: "affinity-blue-energy" },
    update: { genderRestriction: "male", createdById: shilton.id },
    create: {
      id: "affinity-blue-energy",
      name: "Blue Energy",
      kind: "affinity",
      description: "Affinity group for male employees across KenGen -- discussions, mentorship, and wellness support.",
      isPublic: true,
      genderRestriction: "male",
      createdById: shilton.id,
    },
  });

  const pinkEnergy = await prisma.group.upsert({
    where: { id: "affinity-pink-energy" },
    update: { genderRestriction: "female", createdById: shilton.id },
    create: {
      id: "affinity-pink-energy",
      name: "Pink Energy",
      kind: "affinity",
      description: "Affinity group for female employees across KenGen -- discussions, mentorship, and wellness support.",
      isPublic: true,
      genderRestriction: "female",
      createdById: shilton.id,
    },
  });

  await prisma.groupMember.createMany({
    data: [
      // Y-GEN: employees comfortably under 33 (born 1994 or later).
      { groupId: yGen.id, userId: moreEmployees.grace.id, role: "member" },
      { groupId: yGen.id, userId: moreEmployees.ruth.id, role: "member" },
      { groupId: yGen.id, userId: moreEmployees.samuel.id, role: "leader" },
      { groupId: yGen.id, userId: moreEmployees.lucy.id, role: "member" },
      // Blue Energy: male employees.
      { groupId: blueEnergy.id, userId: shilton.id, role: "member" },
      { groupId: blueEnergy.id, userId: otieno.id, role: "leader" },
      { groupId: blueEnergy.id, userId: moreEmployees.kevin.id, role: "member" },
      { groupId: blueEnergy.id, userId: moreEmployees.peter.id, role: "member" },
      { groupId: blueEnergy.id, userId: moreEmployees.jmutua.id, role: "member" },
      { groupId: blueEnergy.id, userId: moreEmployees.domondi.id, role: "member" },
      { groupId: blueEnergy.id, userId: moreEmployees.dkimani.id, role: "member" },
      { groupId: blueEnergy.id, userId: moreEmployees.samuel.id, role: "member" },
      // Pink Energy: female employees.
      { groupId: pinkEnergy.id, userId: wanjiru.id, role: "member" },
      { groupId: pinkEnergy.id, userId: achieng.id, role: "leader" },
      { groupId: pinkEnergy.id, userId: moreEmployees.grace.id, role: "member" },
      { groupId: pinkEnergy.id, userId: moreEmployees.susan.id, role: "member" },
      { groupId: pinkEnergy.id, userId: moreEmployees.alice.id, role: "member" },
      { groupId: pinkEnergy.id, userId: moreEmployees.mercy.id, role: "member" },
      { groupId: pinkEnergy.id, userId: moreEmployees.ruth.id, role: "member" },
      { groupId: pinkEnergy.id, userId: moreEmployees.lucy.id, role: "member" },
    ],
  });

  const announcement = await prisma.post.create({
    data: {
      content:
        "Open enrollment for the staff medical scheme starts Monday. HR will be holding sessions at Olkaria, Kindaruma, and the Nairobi head office all week -- check the calendar for your station's slot.",
      kind: "announcement",
      authorId: achieng.id,
    },
  });

  const kudos = await prisma.post.create({
    data: {
      content:
        "Shoutout to the Olkaria V commissioning team for hitting full capacity two weeks ahead of schedule. Excellent work coordinating across shifts.",
      kind: "kudos",
      authorId: otieno.id,
    },
  });

  const groupPost = await prisma.post.create({
    data: {
      content:
        "Scheduled maintenance on Kindaruma Unit 3 turbine bearings starts Thursday 6am. Expect a brief output dip -- coordinate with the control room before any additional switching.",
      kind: "update",
      authorId: wanjiru.id,
    },
  });

  const hsePost = await prisma.post.create({
    data: {
      content:
        "Reminder: updated PPE guidelines for geothermal wellhead sites are now on the intranet. All field staff must complete the refresher module by end of month.",
      kind: "update",
      authorId: achieng.id,
    },
  });

  // Sample official circulars -- admin-authored posts with a PDF
  // attachment, tagged kind:"circular" so PostCard renders the distinct
  // "Circular" badge and the feed treats them as official notices.
  const circular1 = await prisma.post.create({
    data: {
      content:
        "CIRCULAR: Revised staff medical scheme rates take effect from next month. See the attached notice for the full rate schedule and enrollment deadlines.",
      kind: "circular",
      mediaUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
      mediaType: "pdf",
      mediaName: "Circular - Medical Scheme Rate Revision.pdf",
      authorId: shilton.id,
    },
  });

  const circular2 = await prisma.post.create({
    data: {
      content:
        "CIRCULAR: Updated site access and visitor protocol for all power stations, effective immediately. All station managers must brief their teams this week.",
      kind: "circular",
      mediaUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
      mediaType: "pdf",
      mediaName: "Circular - Site Access Protocol.pdf",
      authorId: shilton.id,
    },
  });

  await prisma.like.createMany({
    data: [
      { postId: announcement.id, userId: shilton.id },
      { postId: kudos.id, userId: shilton.id },
      { postId: kudos.id, userId: wanjiru.id },
      { postId: groupPost.id, userId: otieno.id },
      { postId: hsePost.id, userId: wanjiru.id },
      { postId: circular1.id, userId: wanjiru.id },
      { postId: circular1.id, userId: otieno.id },
      { postId: circular2.id, userId: achieng.id },
    ],
  });

  await prisma.comment.create({
    data: {
      content: "Control room has been notified, thanks for the heads up.",
      postId: groupPost.id,
      authorId: shilton.id,
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        recipientId: shilton.id,
        type: "comment",
        message: "Wanjiru Kamau commented on your post",
      },
      {
        recipientId: shilton.id,
        type: "like",
        message: "Brian Otieno and 12 others liked your post",
      },
      {
        recipientId: shilton.id,
        type: "announcement",
        message: "HSE Committee posted a company-wide announcement",
      },
    ],
  });

  // ---------------------------------------------------------------------
  // Featured, long-form posts for the home feed -- real photos hotlinked
  // from KenGen's own official site (kengen.co.ke) and two real KenGen
  // videos embedded from the company's official YouTube channel, each
  // paired with a substantial, descriptive write-up and a full comment
  // thread. These exist so the feed feels alive and populated on first
  // load, rather than a wall of short one-line status updates.
  // ---------------------------------------------------------------------
  const imagePool = [
    "https://www.kengen.co.ke/wp-content/uploads/2026/06/Photo1-Aerial-View-of-Olkaria-Geothermal-Fields-1024x682.jpg",
    "https://www.kengen.co.ke/wp-content/uploads/2026/07/WhatsApp-Image-2026-07-20-at-11.17.38-1024x682.jpeg",
    "https://www.kengen.co.ke/wp-content/uploads/2026/06/Photo-1-1024x683.jpeg",
    "https://www.kengen.co.ke/wp-content/uploads/2026/06/WhatsApp-Image-2026-06-23-at-08.13.08-1024x509.jpeg",
  ];

  const featOlkariaV = await prisma.post.create({
    data: {
      content:
        "Olkaria V hits full commissioning -- a milestone eight years in the making\n\n" +
        "This week the commissioning team signed off on Olkaria V's final acceptance tests, bringing the plant to its full 172MW capacity and closing out a project that broke ground back in 2018. Getting here meant drilling and testing a new set of production wells, laying several kilometres of steam gathering pipeline across the field, and commissioning two 86MW single-flash turbine units back to back without ever taking Olkaria IV offline.\n\n" +
        "What made this one hard wasn't any single piece of equipment -- it was sequencing. Steam field engineering, civil works, turbine erection, and grid interconnection all had to land in the same window, across three different contractor teams, while the rest of the Olkaria complex kept running at full output. Control room shift teams ran extended dry-run protocols for two weeks before the final cutover to make sure synchronization to the grid would be clean on the first attempt. It was.\n\n" +
        "Olkaria V adds meaningfully to the country's green baseload and pushes our geothermal fleet further ahead of any other source in the portfolio. Congratulations to everyone who put in the long shifts to get this plant to commercial operation -- steam field, mechanical, electrical, civil, control room, and the community liaison team who kept residents informed throughout construction.",
      kind: "kudos",
      mediaUrl: imagePool[0],
      mediaType: "image",
      authorId: otieno.id,
    },
  });

  const featWomenEng = await prisma.post.create({
    data: {
      content:
        "Marking Women in Engineering Day: the team keeping Olkaria's turbines turning\n\n" +
        "For Women in Engineering Day, we sat down with a few of the women on our geothermal and electrical teams to talk about what brought them into power generation and what keeps them here. A common thread: nobody grew up picturing themselves at a wellhead in Naivasha or in a switchgear room troubleshooting a protection relay at 2am -- but once they were in it, the scale of the work and the problem-solving pulled them in.\n\n" +
        "KenGen's graduate intake over the last five years has consistently run close to gender parity in engineering roles, and it shows on the ground: today women lead shifts in the control room, run protection and switchgear teams, and sit on the commissioning panels for new plant. It's still not universal across every station, and there's real work left on things like site facilities and rotation scheduling that make field postings more workable for everyone -- but the direction is the right one.\n\n" +
        "To every young woman weighing an engineering degree and wondering whether power generation is a realistic path: it is, and this company would like to be where you land. Happy Women in Engineering Day to all our colleagues out in the field today.",
      kind: "update",
      mediaUrl: imagePool[1],
      mediaType: "image",
      authorId: moreEmployees.grace.id,
    },
  });

  const featTreePlanting = await prisma.post.create({
    data: {
      content:
        "4,200 trees in a single Saturday -- our biggest CSR planting day yet\n\n" +
        "Over the weekend, more than 150 staff volunteers and community members turned out around the Olkaria steam field for this quarter's tree-planting drive, putting close to 4,200 indigenous seedlings in the ground in a single morning. This is part of the ongoing catchment rehabilitation programme tied to our geothermal operations -- steam production draws down groundwater locally, and the reforestation work is one of the ways we help the surrounding watershed recover and stay resilient through the dry seasons.\n\n" +
        "Community scouts from the neighbouring group ranches joined the planting teams and will also be doing the follow-up watering and survival monitoring over the next two dry spells, which is usually where these programmes succeed or quietly fail. Early survival rates from last year's planting site are sitting above 80%, which the forestry partners tell us is well ahead of the regional average for this kind of terrain.\n\n" +
        "Thank you to every department that sent volunteers, and especially to the transport and catering teams who kept 150 people fed and moved around a steam field all day. Same time next quarter -- sign-up sheet will be on the intranet by Monday.",
      kind: "kudos",
      mediaUrl: imagePool[2],
      mediaType: "image",
      authorId: moreEmployees.lucy.id,
    },
  });

  const featWindFarm = await prisma.post.create({
    data: {
      content:
        "Wind fleet availability held above 96% through a tough dry season\n\n" +
        "Worth flagging some good news from the wind side of the business: across this dry season, our wind turbines maintained fleet availability above 96%, even through the maintenance-heavy months when several units were pulled offline in rotation for gearbox inspections. That kind of availability doesn't happen by accident -- it's the predictive maintenance programme the wind team has been running for the last two years, using vibration and oil-condition monitoring to schedule work before something actually fails, instead of after.\n\n" +
        "Wind is still the smallest slice of our generation mix by capacity, but it plays an outsized role during the dry season when hydro output naturally dips. Every extra percentage point of availability from turbines translates directly into less thermal generation dispatched to cover the gap, which matters both for cost and for our renewable energy targets.\n\n" +
        "Credit to the wind operations and maintenance team for the discipline on this one -- it's unglamorous work done mostly in strong wind and dust, and it rarely gets noticed until something goes wrong. This quarter, nothing did.",
      kind: "update",
      mediaUrl: imagePool[3],
      mediaType: "image",
      authorId: moreEmployees.kevin.id,
    },
  });

  const featVideoOlkariaUpgrade = await prisma.post.create({
    data: {
      content:
        "Video: rehabilitating Olkaria I, our oldest geothermal plant\n\n" +
        "Sharing this piece on the Olkaria I upgrade programme -- our oldest geothermal power station is being rehabilitated to lift output to 63.3MW, extending the working life of steam infrastructure that has been running since the plant's original commissioning. For anyone who's newer to the company and hasn't seen the older units up close, this is a good look at what a mid-life turbine rehabilitation actually involves on the ground.",
      kind: "update",
      mediaUrl: "https://www.youtube-nocookie.com/embed/uRmR3mS3E50",
      mediaType: "youtube",
      authorId: wanjiru.id,
    },
  });

  const featVideoGeothermalProcess = await prisma.post.create({
    data: {
      content:
        "Video: how we actually produce geothermal power at Olkaria\n\n" +
        "For anyone outside the steam field teams who's ever wondered exactly how we get from a production well to power on the grid, this short feature walks through the separator stations, the turbines, and the reinjection process end to end. Worth five minutes even if you already know this cold -- it's a solid one to send to family members who still aren't quite sure what you do for a living.",
      kind: "update",
      mediaUrl: "https://www.youtube-nocookie.com/embed/BHQsE8gY7_4",
      mediaType: "youtube",
      authorId: achieng.id,
    },
  });

  await prisma.like.createMany({
    data: [
      { postId: featOlkariaV.id, userId: shilton.id },
      { postId: featOlkariaV.id, userId: wanjiru.id },
      { postId: featOlkariaV.id, userId: achieng.id },
      { postId: featOlkariaV.id, userId: moreEmployees.grace.id },
      { postId: featOlkariaV.id, userId: moreEmployees.peter.id },
      { postId: featOlkariaV.id, userId: moreEmployees.dkimani.id },
      { postId: featWomenEng.id, userId: achieng.id },
      { postId: featWomenEng.id, userId: moreEmployees.alice.id },
      { postId: featWomenEng.id, userId: moreEmployees.susan.id },
      { postId: featWomenEng.id, userId: moreEmployees.ruth.id },
      { postId: featWomenEng.id, userId: moreEmployees.lucy.id },
      { postId: featTreePlanting.id, userId: wanjiru.id },
      { postId: featTreePlanting.id, userId: otieno.id },
      { postId: featTreePlanting.id, userId: moreEmployees.mercy.id },
      { postId: featTreePlanting.id, userId: shilton.id },
      { postId: featWindFarm.id, userId: moreEmployees.peter.id },
      { postId: featWindFarm.id, userId: moreEmployees.samuel.id },
      { postId: featWindFarm.id, userId: otieno.id },
      { postId: featVideoOlkariaUpgrade.id, userId: shilton.id },
      { postId: featVideoOlkariaUpgrade.id, userId: moreEmployees.jmutua.id },
      { postId: featVideoGeothermalProcess.id, userId: wanjiru.id },
      { postId: featVideoGeothermalProcess.id, userId: moreEmployees.lucy.id },
      { postId: featVideoGeothermalProcess.id, userId: moreEmployees.grace.id },
    ],
  });

  await prisma.comment.createMany({
    data: [
      // Olkaria V commissioning
      { postId: featOlkariaV.id, authorId: wanjiru.id, content: "Eight years start to finish and it still landed clean on the first grid sync attempt. Genuinely impressive." },
      { postId: featOlkariaV.id, authorId: moreEmployees.peter.id, content: "The dry-run protocol callout is well deserved -- I sat in on two of those sessions and the level of detail was something else." },
      { postId: featOlkariaV.id, authorId: achieng.id, content: "Congratulations to the full team! Does this change the timeline for the Olkaria VI steam field work at all?" },
      { postId: featOlkariaV.id, authorId: otieno.id, content: "@achieng not directly, VI is on its own drilling schedule, but the gathering pipeline lessons from V are already feeding into the VI design reviews." },
      { postId: featOlkariaV.id, authorId: moreEmployees.dkimani.id, content: "Huge respect to the shift teams who ran those extended dry runs on top of normal rotation. That's the part nobody outside ops sees." },

      // Women in Engineering
      { postId: featWomenEng.id, authorId: moreEmployees.susan.id, content: "This is a great feature. The point about site facilities and rotation scheduling is real -- would love to see that raised formally with station management." },
      { postId: featWomenEng.id, authorId: moreEmployees.ruth.id, content: "Proud to be part of this cohort. Graduate intake parity made a real difference for how normal it felt walking into Seven Forks on day one." },
      { postId: featWomenEng.id, authorId: moreEmployees.alice.id, content: "HR is actually reviewing the field posting policy this quarter partly because of feedback like this -- keep it coming." },
      { postId: featWomenEng.id, authorId: shilton.id, content: "Great piece, thank you Grace for putting this together." },

      // Tree planting
      { postId: featTreePlanting.id, authorId: moreEmployees.mercy.id, content: "The security detail for this one was smooth all day, good turnout and everyone stuck to the briefed routes." },
      { postId: featTreePlanting.id, authorId: otieno.id, content: "4,200 in one morning is a big jump from last quarter's number. Great coordination." },
      { postId: featTreePlanting.id, authorId: wanjiru.id, content: "The 80% survival rate from last year's site is the number that actually matters here -- good to see the follow-up watering paying off." },
      { postId: featTreePlanting.id, authorId: moreEmployees.jmutua.id, content: "Sign me up for next quarter, missed this one because of a site visit." },

      // Wind farm
      { postId: featWindFarm.id, authorId: moreEmployees.samuel.id, content: "96% through the gearbox inspection window is a strong number. Curious what the oil-condition monitoring vendor is -- we could use something similar on the fleet vehicles side." },
      { postId: featWindFarm.id, authorId: otieno.id, content: "Wind stepping up during the dry season is exactly the kind of complementary generation the whole grid mix strategy depends on. Good work." },
      { postId: featWindFarm.id, authorId: moreEmployees.peter.id, content: "Predictive over reactive maintenance is the whole game. Well done to the wind O&M team." },

      // Video comments
      { postId: featVideoOlkariaUpgrade.id, authorId: moreEmployees.jmutua.id, content: "Watched this over lunch, good overview for anyone who joined after the original plant was built." },
      { postId: featVideoOlkariaUpgrade.id, authorId: achieng.id, content: "63.3MW from the oldest unit in the fleet is not a small upgrade. Nice to see it documented properly." },
      { postId: featVideoGeothermalProcess.id, authorId: moreEmployees.lucy.id, content: "Sending this to my family group chat immediately, they still think I 'work with volcanoes.'" },
      { postId: featVideoGeothermalProcess.id, authorId: moreEmployees.grace.id, content: "This is the clearest separator-to-turbine explainer I've seen, will be using this for the next graduate induction." },
      { postId: featVideoGeothermalProcess.id, authorId: wanjiru.id, content: "Five minutes well spent. More of these please." },
    ],
  });

  // ---------------------------------------------------------------------
  // Bulk-generate ~300 posts covering the breadth of KenGen's operations:
  // geothermal, hydro, wind, thermal, safety, CSR, training, corporate
  // announcements, recognition, and events. A subset get a real photo
  // (hotlinked from KenGen's own official site) for visual variety.
  // ---------------------------------------------------------------------
  const rand = (n: number) => Math.floor(Math.random() * n);
  const pick = <T,>(arr: T[]): T => arr[rand(arr.length)];

  type Template = { kind: string; text: string };

  const templates: Template[] = [
    // Geothermal / hydro / wind / thermal operations
    { kind: "update", text: "Steam field pressure at {station} has stabilized following this week's well workover programme." },
    { kind: "update", text: "Completed routine inspection of separator stations at {station} -- no anomalies found." },
    { kind: "update", text: "New production well at {station} successfully tested, adding to steam supply for the turbines." },
    { kind: "update", text: "Reservoir levels at {station} are holding at {pct}% of full capacity after recent rains." },
    { kind: "update", text: "Completed annual turbine overhaul at {station} ahead of schedule." },
    { kind: "update", text: "Spillway gates at {station} tested successfully as part of the wet-season readiness drill." },
    { kind: "update", text: "Generator bearing vibration readings at {station} remain within normal limits after last month's maintenance." },
    { kind: "update", text: "{station} delivered strong output supporting peak grid demand this week." },
    { kind: "update", text: "Corrosion monitoring report for {station} pipelines submitted to the engineering team." },
    { kind: "update", text: "Feasibility studies for additional generation capacity at {station} are progressing on schedule." },
    { kind: "update", text: "Wind turbine availability across our wind sites held above {pct}% this month." },
    { kind: "update", text: "Kipevu thermal plant completed a scheduled fuel system inspection with no issues found." },
    { kind: "update", text: "Thermal generation was dispatched to support grid stability during a period of low hydro output." },
    // Safety
    { kind: "update", text: "Toolbox talk this week at {station} focused on lockout-tagout procedures for rotating equipment." },
    { kind: "kudos", text: "Zero lost-time incidents recorded at {station} for {n} consecutive months -- great work team." },
    { kind: "update", text: "Reminder: updated confined space entry permits are now required for all field work at {station}." },
    { kind: "update", text: "Safety walkabout at {station} identified two near-miss hazards, both closed out within 24 hours." },
    { kind: "announcement", text: "New fire extinguisher inspection schedule now in effect across all {department} facilities." },
    // CSR
    { kind: "update", text: "{n} trees planted this weekend by CSR Volunteers near {station} as part of our reforestation drive." },
    { kind: "update", text: "Blood donation drive at {station} collected {n} units -- thank you to everyone who turned up." },
    { kind: "announcement", text: "KenGen Foundation bursary applications for {station} community schools open this week." },
    { kind: "update", text: "Medical camp held for the community around {station} in partnership with the KenGen Foundation." },
    // Training & digitization
    { kind: "announcement", text: "New SAP module training for {department} staff begins next week -- sign up on the LMS." },
    { kind: "update", text: "Digitization of {department} records is now {pct}% complete." },
    { kind: "update", text: "Graduate trainees rotating through {department} presented their onboarding projects today." },
    { kind: "update", text: "{department} completed a two-day workshop on the updated procurement policy." },
    // Corporate / projects
    { kind: "announcement", text: "Green Energy Park at Olkaria onboarded a new investor this month, growing our green industrialization pipeline." },
    { kind: "announcement", text: "Q{n} financial results show steady growth in generation revenue -- full report on the investor relations page." },
    { kind: "announcement", text: "Our renewable energy development pipeline now targets over 5,000MW over the coming years." },
    { kind: "announcement", text: "Feasibility work continues on nuclear power as part of our long-term generation mix planning." },
    // Recognition
    { kind: "kudos", text: "Congratulations to the {department} team for closing out this quarter's maintenance backlog ahead of target." },
    { kind: "kudos", text: "Shoutout to the {station} operations crew for maintaining {pct}% plant availability this month." },
    { kind: "kudos", text: "Employee of the Month goes to a colleague in {department} for outstanding contribution to the safety programme." },
    { kind: "kudos", text: "Well done to the {station} team for zero unplanned outages this quarter." },
    // Events
    { kind: "event", text: "Family Day at {station} is scheduled for next month -- registration link on the intranet." },
    { kind: "event", text: "Sports trials for the {interest} happening this Friday, all welcome." },
    { kind: "event", text: "Annual Wellness Week kicks off Monday with health screenings available at {station} and head office." },
    // General announcements
    { kind: "announcement", text: "New parking arrangements at {station} take effect from Monday -- see the notice board for details." },
    { kind: "announcement", text: "IT will carry out scheduled maintenance on the SAP system this weekend; expect brief downtime." },
    { kind: "announcement", text: "Open enrollment for the staff pension scheme review closes at the end of the month." },
    { kind: "announcement", text: "Updated travel and per diem policy is now available on the HR portal." },
    // Fleet & maintenance -- always posted to the Fleet & Transport
    // community (via {fleet}) rather than a random department, so this
    // feature reliably has visible sample content.
    { kind: "update", text: "{fleet} completed scheduled servicing on {n} pool vehicles this week -- all back in circulation." },
    { kind: "announcement", text: "{fleet}: updated vehicle requisition form now live on the intranet -- please use it for all new booking requests." },
    { kind: "update", text: "Fuel efficiency audit across the {station} vehicle fleet showed a {pct}% improvement over last quarter." },
    { kind: "announcement", text: "{fleet} reminder: all drivers must renew their defensive driving certification by the end of the month." },
    { kind: "update", text: "{fleet} has onboarded {n} new utility vehicles to support field operations at {station}." },
    { kind: "kudos", text: "Well done to {fleet} for keeping fleet uptime above {pct}% despite a heavy field-service quarter." },
  ];

  function fillTemplate(t: Template) {
    let text = t.text;
    // These templates still mention a station/department/interest/fleet
    // name for flavor, but since that taxonomy no longer exists as real
    // Group rows (see note above), the posts they generate are always
    // ungrouped -- they just show up in the main feed.
    const groupId: string | null = null;

    if (text.includes("{station}")) {
      text = text.split("{station}").join(pick(stationNames));
    }
    if (text.includes("{department}")) {
      text = text.split("{department}").join(pick(departmentNames));
    }
    if (text.includes("{interest}")) {
      text = text.split("{interest}").join(pick(interestNames));
    }
    if (text.includes("{fleet}")) {
      text = text.split("{fleet}").join("Fleet & Transport");
    }
    text = text.split("{pct}").join(String(90 + rand(10)));
    text = text.split("{mw}").join(String(50 + rand(200)));
    text = text.split("{n}").join(String(1 + rand(12)));

    return { text, groupId };
  }

  const allAuthors = [shilton, wanjiru, otieno, achieng, ...Object.values(moreEmployees)];
  const POST_COUNT = 300;
  const now = Date.now();
  const bulkPosts: { id: string; authorId: string; createdAt: Date }[] = [];

  for (let i = 0; i < POST_COUNT; i++) {
    const template = pick(templates);
    const { text, groupId } = fillTemplate(template);
    const author = pick(allAuthors);
    const hasImage = rand(10) === 0; // roughly 1 in 10 posts gets a photo
    const createdAt = new Date(
      now - rand(60) * 24 * 60 * 60 * 1000 - rand(24 * 60) * 60 * 1000
    );

    const post = await prisma.post.create({
      data: {
        content: text,
        kind: template.kind,
        mediaUrl: hasImage ? pick(imagePool) : null,
        mediaType: hasImage ? "image" : null,
        authorId: author.id,
        groupId,
        createdAt,
      },
    });
    bulkPosts.push({ id: post.id, authorId: post.authorId, createdAt: post.createdAt });
  }

  const likeRows: { postId: string; userId: string }[] = [];
  for (const post of bulkPosts) {
    const likerCount = rand(4); // 0-3 likes per post
    const likers = new Set<string>();
    for (let i = 0; i < likerCount; i++) {
      const liker = pick(allAuthors);
      if (liker.id !== post.authorId) likers.add(liker.id);
    }
    for (const userId of likers) {
      likeRows.push({ postId: post.id, userId });
    }
  }
  if (likeRows.length) {
    await prisma.like.createMany({ data: likeRows });
  }

  // ---------------------------------------------------------------------
  // Comments on a healthy chunk of the bulk-generated posts, so the feed
  // has real conversation on it beyond the handful of featured posts
  // above. Generic enough to make sense as a reply to almost any
  // operational update, announcement, or kudos post.
  // ---------------------------------------------------------------------
  const commentPool = [
    "Thanks for the update, appreciate the visibility on this.",
    "Great work, team.",
    "Noted -- will brief my team on this during our next stand-up.",
    "Good to see this on schedule.",
    "Nice one! Well deserved.",
    "Appreciate the quick turnaround here.",
    "This is useful, thanks for posting it here instead of just email.",
    "Solid work as always.",
    "Any update on timelines for the next phase?",
    "Good catch -- glad this was flagged early.",
    "Congrats to everyone involved.",
    "Bookmarking this for our next planning meeting.",
    "Thanks for sharing, wasn't aware of this.",
    "This lines up with what we discussed at the last ops review.",
    "Well done, keep it up.",
    "Appreciate the transparency on this one.",
    "Good news to end the week on.",
    "Following up on this with my team, thanks for posting.",
  ];

  const commentRows: { postId: string; authorId: string; content: string; createdAt: Date }[] = [];
  for (const post of bulkPosts) {
    if (rand(10) >= 4) continue; // ~40% of bulk posts get at least one comment
    const commentCount = 1 + rand(3); // 1-3 comments
    const commenters = new Set<string>();
    for (let i = 0; i < commentCount; i++) {
      const commenter = pick(allAuthors);
      if (commenter.id !== post.authorId) commenters.add(commenter.id);
    }
    for (const authorId of commenters) {
      const offsetMs = rand(4) * 24 * 60 * 60 * 1000 + rand(24 * 60) * 60 * 1000;
      const createdAt = new Date(Math.min(post.createdAt.getTime() + offsetMs, now));
      commentRows.push({ postId: post.id, authorId, content: pick(commentPool), createdAt });
    }
  }
  if (commentRows.length) {
    await prisma.comment.createMany({ data: commentRows });
  }

  // ---------------------------------------------------------------------
  // A handful of active Stories so the Stories bar isn't empty on first
  // load. Backdated by a few hours each so they're still within the 24h
  // window but not all posted at the exact same instant.
  // ---------------------------------------------------------------------
  const storyCaptions = [
    "On site this morning ☀️",
    "Great turnout at today's briefing",
    "Steam field views never get old",
    "Wrapping up the shift",
    "Safety first, always",
  ];
  const storyAuthors = [wanjiru, otieno, achieng, moreEmployees.grace, moreEmployees.samuel];
  for (let i = 0; i < storyAuthors.length; i++) {
    const author = storyAuthors[i];
    if (!author) continue;
    const createdAt = new Date(now - rand(18) * 60 * 60 * 1000);
    await prisma.story.create({
      data: {
        authorId: author.id,
        imageUrl: pick(imagePool),
        caption: storyCaptions[i % storyCaptions.length],
        createdAt,
        expiresAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
      },
    });
  }

  // A few saved posts for the demo account so /saved isn't empty either.
  await prisma.savedPost.createMany({
    data: [
      { userId: shilton.id, postId: kudos.id },
      { userId: shilton.id, postId: hsePost.id },
    ],
  });

  // ---------------------------------------------------------------------
  // Example News & Articles -- long-form content, distinct from short
  // feed posts, so the feature isn't launching empty.
  // ---------------------------------------------------------------------
  await prisma.article.createMany({
    data: [
      {
        title: "Olkaria V Reaches Full Commissioning Capacity Ahead of Schedule",
        category: "Company News",
        coverImageUrl: imagePool[0],
        authorId: otieno.id,
        content:
          "The Olkaria V geothermal power plant has officially reached full commissioning capacity, two weeks ahead of its planned schedule -- a milestone that adds significantly to the steam-to-power output from the Olkaria geothermal complex.\n\nThe achievement is the result of months of close coordination between the drilling, steam field, and plant operations teams, who worked through several rounds of testing to validate turbine performance against design specifications.\n\n\"This is a strong example of what cross-functional teams can achieve when shift handovers, maintenance windows, and steam field management are tightly synchronized,\" said Brian Otieno, Plant Manager. \"Every team, from well testing to the control room, played a part in getting us here early.\"\n\nWith Olkaria V now at full output, the plant strengthens the geothermal contribution to the national grid and supports KenGen's ongoing renewable energy expansion targets. Staff across the Olkaria complex are recognized for their contribution to this milestone.",
      },
      {
        title: "Inside the Steam Field: How We Manage Geothermal Reservoirs for the Long Term",
        category: "Technical",
        coverImageUrl: imagePool[1],
        authorId: wanjiru.id,
        content:
          "Geothermal power looks simple from the outside: steam comes up from the ground, spins a turbine, and produces electricity. In practice, keeping that steam supply stable for decades requires constant, careful reservoir management.\n\nAt Olkaria, our reservoir engineering team continuously monitors well pressure, temperature, and flow characteristics across hundreds of production and reinjection wells. This data feeds into reservoir models that help us decide where to drill new wells, when to work over existing ones, and how much reinjection is needed to sustain pressure in the field over time.\n\nReinjection -- returning spent geothermal fluid back into the reservoir -- is one of the most important tools we have. Done well, it extends the productive life of the field and reduces environmental impact at the surface. Done poorly, it can cause premature cooling of production wells. Getting the balance right is as much art as science, built on years of field data and experience.\n\nAs we bring new units online, this kind of technical discipline is what allows KenGen to keep expanding geothermal capacity without compromising the long-term health of the fields we depend on. It's also why we're investing heavily in training the next generation of reservoir engineers coming through our graduate programme.",
      },
      {
        title: "Building a Zero-Incident Safety Culture Across Our Stations",
        category: "Safety",
        coverImageUrl: imagePool[2],
        authorId: achieng.id,
        content:
          "Safety performance across KenGen's stations has improved steadily over the past few years, and it hasn't happened by accident. It's the result of a deliberate shift in how we think about safety -- from a compliance checklist to a shared responsibility that every employee, contractor, and visitor plays a part in.\n\nToolbox talks before every shift, visible safety walkabouts by supervisors, and a genuinely open near-miss reporting process have all contributed to catching hazards before they become incidents. Several of our stations have now gone many consecutive months without a lost-time incident -- a record we want to see become the norm everywhere, not the exception.\n\nOne of the biggest changes has been encouraging staff to report near-misses without fear of blame. A near-miss reported and closed out is a incident prevented. We've seen firsthand how a hazard flagged during a routine walkabout -- a worn cable, a missing guard rail, an expired permit -- can be the difference between a normal shift and a serious injury.\n\nWe still have work to do, particularly around contractor safety induction and confined space procedures at some of our older sites. But the direction of travel is clear, and it's a credit to everyone who takes the extra minute to do a job safely rather than quickly.",
      },
      {
        title: "Powering Communities: A Year of KenGen Foundation Impact",
        category: "CSR",
        coverImageUrl: imagePool[3],
        authorId: shilton.id,
        content:
          "Beyond the turbines and transmission lines, KenGen's presence in the communities around our stations shows up in classrooms, clinics, and reforested hillsides. This past year, the KenGen Foundation expanded its bursary programme, medical outreach camps, and tree-planting initiatives across several of our station catchment areas.\n\nNear our hydro stations along the Tana River cascade, community reforestation drives have planted thousands of trees this year alone, supporting watershed protection that benefits both the surrounding communities and the long-term reliability of our hydro generation. Employee volunteers from CSR Volunteers have been central to organizing these drives on weekends, often alongside local schools.\n\nBursary support for students in host communities around our geothermal and hydro sites continues to grow, easing the burden on families and opening doors for students who might otherwise have had to drop out. Combined with medical camps offering free screenings and consultations, these programmes reflect a simple idea: KenGen's success should be felt well beyond the fence line of our power stations.\n\nIf you'd like to get involved in an upcoming CSR activity near your station, reach out to the CSR Volunteers group -- new volunteers are always welcome.",
      },
    ],
  });

  // ---------------------------------------------------------------------
  // Events calendar -- a mix of upcoming and past events, some tied to a
  // group (so the group page's event context makes sense) and some
  // company-wide, plus a handful of RSVPs so attendee counts aren't zero.
  // ---------------------------------------------------------------------
  const dayMs = 24 * 60 * 60 * 1000;
  const eventDefs = [
    {
      title: "Q3 Safety Townhall",
      description: "Company-wide safety performance review and open Q&A with the HSE Committee.",
      location: "Head Office Auditorium / livestreamed to all stations",
      startAt: new Date(now + 3 * dayMs),
      author: achieng,
      groupId: null,
      attendees: [shilton, wanjiru, otieno, moreEmployees.mercy],
    },
    {
      title: "Graduate Trainee Onboarding Showcase",
      description: "Graduate trainees present their rotation projects from the last six months.",
      location: "Nairobi Head Office",
      startAt: new Date(now + 7 * dayMs),
      author: moreEmployees.lucy,
      groupId: null,
      attendees: [moreEmployees.ruth, moreEmployees.samuel, shilton],
    },
    {
      title: "Olkaria Family Day",
      description: "Annual family day for staff and families based at the Olkaria complex.",
      location: "Olkaria Sports Grounds",
      startAt: new Date(now + 14 * dayMs),
      author: wanjiru,
      groupId: null,
      attendees: [wanjiru, achieng, moreEmployees.grace],
    },
    {
      title: "Plant Engineers Technical Forum",
      description: "Monthly cross-station technical Q&A -- bring your toughest maintenance puzzles.",
      location: "Virtual (Meetings room link posted the morning of)",
      startAt: new Date(now + 1 * dayMs),
      author: shilton,
      groupId: null,
      attendees: [wanjiru, otieno, moreEmployees.kevin, moreEmployees.peter],
    },
    {
      title: "SAP Module Refresher Training",
      description: "Hands-on refresher for the updated procurement and finance modules.",
      location: "ICT Training Lab, Head Office",
      startAt: new Date(now - 5 * dayMs),
      author: moreEmployees.alice,
      groupId: null,
      attendees: [moreEmployees.susan, moreEmployees.jmutua],
    },
  ];

  for (const def of eventDefs) {
    if (!def.author) continue;
    const event = await prisma.event.create({
      data: {
        title: def.title,
        description: def.description,
        location: def.location,
        startAt: def.startAt,
        authorId: def.author.id,
        groupId: def.groupId,
      },
    });
    const attendeeRows = def.attendees
      .filter((a): a is NonNullable<typeof a> => Boolean(a))
      .map((a) => ({ eventId: event.id, userId: a.id, status: "like" }));
    if (attendeeRows.length) {
      await prisma.eventAttendee.createMany({ data: attendeeRows });
    }
  }

  // ---------------------------------------------------------------------
  // A sample poll -- a Post of kind:"poll" carrying the question as its
  // content, with the structured options/votes living on the linked Poll.
  // ---------------------------------------------------------------------
  const pollPost = await prisma.post.create({
    data: {
      content: "What should this quarter's Wellness Week focus on?",
      kind: "poll",
      authorId: moreEmployees.alice.id,
      poll: {
        create: {
          options: {
            create: [
              { text: "On-site health screenings" },
              { text: "Mental health & stress management sessions" },
              { text: "Fitness challenges & sports tournaments" },
              { text: "Nutrition workshops" },
            ],
          },
        },
      },
    },
    include: { poll: { include: { options: true } } },
  });

  if (pollPost.poll) {
    // Look up by text rather than array position -- Prisma doesn't
    // guarantee the options come back in creation order, and PollOption
    // has no createdAt field to sort by.
    const findOption = (text: string) => pollPost.poll!.options.find((o) => o.text === text)!;
    const screenings = findOption("On-site health screenings");
    const mentalHealth = findOption("Mental health & stress management sessions");
    const fitness = findOption("Fitness challenges & sports tournaments");
    await prisma.pollVote.createMany({
      data: [
        { optionId: screenings.id, userId: shilton.id },
        { optionId: screenings.id, userId: wanjiru.id },
        { optionId: mentalHealth.id, userId: otieno.id },
        { optionId: mentalHealth.id, userId: achieng.id },
        { optionId: mentalHealth.id, userId: moreEmployees.grace.id },
        { optionId: fitness.id, userId: moreEmployees.kevin.id },
        { optionId: fitness.id, userId: moreEmployees.peter.id },
      ],
    });
  }

  // ---------------------------------------------------------------------
  // Innovation ideas portal -- a spread of statuses so the pipeline
  // (submitted -> under_review -> approved/declined -> implemented)
  // isn't launching with everything stuck at "submitted".
  // ---------------------------------------------------------------------
  const ideaDefs = [
    {
      title: "Automate turbine vibration log entry",
      description:
        "Right now field technicians hand-copy vibration readings from the analyzer into a spreadsheet. A simple mobile form feeding straight into the SCADA historian would cut transcription errors and save time on every round.",
      category: "Technology",
      status: "implemented",
      author: moreEmployees.kevin,
      voters: [
        { user: shilton, stance: "support" },
        { user: otieno, stance: "support" },
        { user: moreEmployees.peter, stance: "support" },
        { user: moreEmployees.samuel, stance: "neutral" },
      ],
    },
    {
      title: "Shared vehicle booking calendar across stations",
      description:
        "Fleet vehicles often sit idle at one station while another station is short. A shared booking calendar visible across stations would let teams see and request idle vehicles instead of requesting a new one each time.",
      category: "Cost Saving",
      status: "approved",
      author: moreEmployees.jmutua,
      voters: [
        { user: otieno, stance: "support" },
        { user: achieng, stance: "support" },
        { user: moreEmployees.mercy, stance: "support" },
        { user: moreEmployees.dkimani, stance: "neutral" },
      ],
    },
    {
      title: "Solar-assisted lighting for remote wellhead sites",
      description:
        "Several remote wellhead access roads have no lighting, which slows night-shift safety checks. Cheap solar-assisted lighting at key junctions would improve visibility without needing grid extension.",
      category: "Safety",
      status: "under_review",
      author: wanjiru,
      voters: [
        { user: achieng, stance: "support" },
        { user: moreEmployees.grace, stance: "support" },
        { user: moreEmployees.peter, stance: "neutral" },
      ],
    },
    {
      title: "Digitize contractor safety induction sign-off",
      description:
        "Contractor safety inductions are still done on paper forms that get filed away and are hard to audit. A simple digital sign-off with a searchable log would make audits much faster.",
      category: "Process Improvement",
      status: "submitted",
      author: moreEmployees.mercy,
      voters: [
        { user: achieng, stance: "support" },
        { user: moreEmployees.domondi, stance: "neutral" },
      ],
    },
    {
      title: "Central spares inventory dashboard",
      description:
        "Each station tracks its own spares inventory separately, which sometimes means one station orders a part that's sitting unused at another. A shared, searchable dashboard would help teams borrow before buying.",
      category: "Cost Saving",
      status: "declined",
      author: moreEmployees.peter,
      voters: [
        { user: moreEmployees.kevin, stance: "support" },
        { user: moreEmployees.susan, stance: "against" },
        { user: moreEmployees.jmutua, stance: "against" },
      ],
    },
  ];

  for (const def of ideaDefs) {
    if (!def.author) continue;
    const idea = await prisma.idea.create({
      data: {
        title: def.title,
        description: def.description,
        category: def.category,
        status: def.status,
        authorId: def.author.id,
      },
    });
    const voteRows = def.voters
      .filter((v): v is { user: NonNullable<typeof v.user>; stance: string } => Boolean(v.user))
      .map((v) => ({ ideaId: idea.id, userId: v.user.id, stance: v.stance }));
    if (voteRows.length) {
      await prisma.ideaVote.createMany({ data: voteRows });
    }
  }

  // ---------------------------------------------------------------------
  // Training & e-learning -- a small catalogue spanning the categories the
  // Course model supports, with a few completions recorded.
  // ---------------------------------------------------------------------
  const courseDefs = [
    {
      title: "Confined Space Entry Refresher",
      description: "Annual refresher covering permit requirements, atmospheric testing, and rescue procedures for confined space work.",
      category: "Safety",
      durationMins: 45,
      completions: [wanjiru, otieno, moreEmployees.kevin],
    },
    {
      title: "Anti-Bribery & Corruption Compliance",
      description: "Mandatory annual compliance training covering KenGen's anti-bribery policy and reporting channels.",
      category: "Compliance",
      durationMins: 30,
      completions: [shilton, achieng, moreEmployees.susan, moreEmployees.jmutua],
    },
    {
      title: "SCADA Fundamentals for Field Engineers",
      description: "Introduction to SCADA architecture, tag naming conventions, and common troubleshooting steps used across KenGen stations.",
      category: "Technical",
      durationMins: 90,
      completions: [moreEmployees.grace, moreEmployees.samuel],
    },
    {
      title: "Leading High-Performing Teams",
      description: "A practical course on shift handover discipline, feedback, and coaching for supervisors and plant managers.",
      category: "Leadership",
      durationMins: 60,
      completions: [otieno],
    },
    {
      title: "New Employee Onboarding: Systems & Policies",
      description: "Everything new hires need on internal systems, HR policies, and who's who across departments.",
      category: "Onboarding",
      durationMins: 40,
      completions: [moreEmployees.lucy],
    },
  ];

  for (const def of courseDefs) {
    const course = await prisma.course.create({
      data: {
        title: def.title,
        description: def.description,
        category: def.category,
        durationMins: def.durationMins,
        createdById: achieng.id,
      },
    });
    const completionRows = def.completions
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .map((c) => ({ courseId: course.id, userId: c.id }));
    if (completionRows.length) {
      await prisma.courseCompletion.createMany({ data: completionRows });
    }
  }

  // ---------------------------------------------------------------------
  // Document sharing library -- policies, forms, and templates. These
  // point at the same publicly-hosted dummy PDF used for circulars, since
  // there's no real KenGen document to hotlink for a demo.
  // ---------------------------------------------------------------------
  const dummyPdf = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";
  await prisma.document.createMany({
    data: [
      {
        title: "Leave Application Form",
        description: "Standard form for annual, sick, and compassionate leave requests.",
        fileUrl: dummyPdf,
        fileName: "Leave Application Form.pdf",
        fileType: "pdf",
        category: "Form",
        uploadedById: moreEmployees.alice.id,
      },
      {
        title: "Travel & Per Diem Policy",
        description: "Updated policy covering domestic and international travel allowances.",
        fileUrl: dummyPdf,
        fileName: "Travel and Per Diem Policy.pdf",
        fileType: "pdf",
        category: "Policy",
        uploadedById: moreEmployees.alice.id,
      },
      {
        title: "Confined Space Entry Permit Template",
        description: "Permit template required before any confined space work begins.",
        fileUrl: dummyPdf,
        fileName: "Confined Space Entry Permit.pdf",
        fileType: "pdf",
        category: "Safety",
        uploadedById: achieng.id,
      },
      {
        title: "Q2 Generation Performance Report",
        description: "Quarterly generation output and availability report across all stations.",
        fileUrl: dummyPdf,
        fileName: "Q2 Generation Performance Report.pdf",
        fileType: "pdf",
        category: "Report",
        uploadedById: otieno.id,
      },
      {
        title: "Vehicle Requisition Form",
        description: "Form for requesting a pool vehicle for field or official travel.",
        fileUrl: dummyPdf,
        fileName: "Vehicle Requisition Form.pdf",
        fileType: "pdf",
        category: "Form",
        uploadedById: moreEmployees.jmutua.id,
      },
    ],
  });

  console.log(`Seed complete. Generated ${POST_COUNT} additional posts.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
