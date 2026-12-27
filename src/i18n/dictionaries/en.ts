// English is the source language. Every other dictionary is typed against this file, so
// adding a key here is a compile error until th.ts and zh.ts carry it too.
//
// Strings are keyed semantically (heroTitleA, not "Stay somewhere") and the keys match
// design_handoff_agentsiam_portal/i18n.js, so a string can be traced back to the design.
// Some values were written for this site rather than taken from the handoff -- the
// handoff's portal has a search bar and 50 listings, this site has one property. All 296
// keys were reviewed in English, Thai and Chinese on 23/08/2026 and the findings applied.
// Everything else is the handoff's own translation. Findings and the reasoning are in
// agentsiam-consulting/as-work/website/2026-08-18-website-launch-blockers/copy-review-findings.md.

export const en = {
  langName: "English",

  // -- chrome -------------------------------------------------------------
  navStay: "Stay",
  navGuests: "Guests",
  navDestinations: "Destinations",
  navListProperty: "Have us manage yours",
  navOwners: "Property Owners",
  navContact: "Contact",
  skipToContent: "Skip to content",
  languageLabel: "Language",

  footStay: "Stay",
  footOwners: "Owners",
  footCompany: "Company",
  footLegal: "Legal",
  footContact: "Contact",
  footHow: "How it works",
  businessServices: "Business Services",
  terms: "Terms & conditions",
  privacy: "Privacy policy",
  copyright: "© 2026 AgentSiam Co., Ltd.", // replaces the handoff's "Prototype -- sample data"

  // Shown on /th and /zh above long-form copy that has not been translated yet.
  pendingNote:
    "Property descriptions, legal pages and the detailed owner information below are currently available in English.",

  // -- home ---------------------------------------------------------------
  heroEyebrow: "Chiang Mai · by the night or the month",
  heroTitleA: "A home in Chiang Mai,",
  heroTitleB: "for a week or a year.",
  heroSub: "Whole houses we run ourselves, by the night or the month, with people here who answer through your stay. Want somewhere else? We find privately owned homes for any length of stay and introduce you to the owner.",
  viewProperty: "See the houses",

  forGuests: "For guests",
  forOwners: "For owners",
  guestPanelTitle: "I want to stay here.",
  guestPanelBody:
    "Book direct and you get the rate without the platform markup, and a local number that answers.",
  ownerPanelTitle: "I own a property here.",
  ownerPanelBody:
    "A plan before a contract: what your property could earn, before you sign anything.",
  ownerPanelLink: "See how management works",

  featuredTitle: "Our properties",
  featuredSub: "Homes in Chiang Mai. Book online or send us a message. Can't find a fit? We can ask private owners we work with.",

  whyA: "Direct rate, no platform markup",
  whyABody:
    "The total you see before you pay is what is charged: no platform service fee, nothing added at checkout.",
  whyB: "The people who run the house",
  whyBBody: "Not a call centre in another timezone. We live in Chiang Mai, answer your messages ourselves, and can be at the house.",
  whyC: "TM30 filed for you",
  whyCBody: "We file the TM30 report to Immigration for every foreign guest ourselves, so it is never left to you.",

  guestReviews: "What guests said",
  ratingOn: "{r} on {source}",
  ratingAria: "Rated {r} out of 5 on {source}",

  ownerBandTitle: "Thinking of renting yours out?",
  ownerBandSub: "A menu, not a fixed path. Take the services your property needs and leave the ones it does not. We will tell you which is which.",
  ownerBandFoot: "Houses, townhouses and small buildings in Chiang Mai. Condos too, where the building permits short stays in writing.",
  checkQualify: "Check if yours qualifies",
  bookStudy: "Book a feasibility study",
  talkToUs: "Tell us about your property",
  svcStudyTitle: "Feasibility",
  svcStudyBody:
    "We model what your property would actually earn here, against real occupancy in your area. For when there is no track record to read yet.",
  svcPermissionTitle: "Permission",
  svcPermissionBody:
    "Thailand's rules on short stays are specific and often misread. We establish what your building and title genuinely allow, and file for you.",
  svcManagementTitle: "Management",
  svcManagementBody:
    "Listings, pricing, guests, maintenance. A local team on the ground, not a dashboard. Most owners start here.",

  closingGuest: "Still looking for somewhere to stay?",
  closingOwner: "Thinking about renting yours out?",

  // -- /how-it-works ------------------------------------------------------
  ownerHeroEyebrow: "For property owners · Chiang Mai",
  ownerHeroTitle: "The problem is rarely the price.",
  ownerHeroSub: "It is that too few of the right people see your property, and too few of those book. We run what moves both. Take only the services your property needs, and leave the rest.",
  menuTitle: "The menu",
  menuForWho: "Who it is for",
  routeTitle: "Where owners like you usually start",
  routeBody: "Nobody buys all six. What you need depends on whether the property is already earning, and whether it is already licensed. These are the four situations owners are usually in.",
  route1When: "Already listed, and it is doing well",
  route1Take: "Management. Permission too, if you do not hold one.",
  route1Why: "Your own occupancy and rate history is better evidence than anything we could model, so there is nothing for a study to tell you. We read your numbers instead, and it costs you nothing.",
  route2When: "Listed, but the bookings are not coming",
  route2Take: "Start with the study, then management.",
  route2Why: "The question here is diagnostic rather than whether to begin: is it the listing, the pricing, the photographs — or the property. The study answers that against real local comparables instead of guessing, and it is the cheapest thing on this page.",
  route3When: "Not listed yet",
  route3Take: "Study, then permission, then management. Or meet us through a guest first.",
  route3Why: "There is no history to read, so the numbers have to be modelled before anyone should commit money to it. This is the route the study was built for, and the one where a No-Go saves you the most. And when we have a guest looking for a home like yours, we can place them with you before you sign anything, for a one-off fee on that booking only, so you see us deliver first.",
  route4When: "Already with another co-host",
  route4Take: "Bring us your numbers. Management when you are ready.",
  route4Why: "We will look at what the property is actually doing before suggesting anything. If the study would not tell you more than your own statements already do, we will say so rather than sell it to you.",
  vibeNimman: "cafés, co-working and the city's design district",
  vibeOldCity: "inside the moat, temples and the Sunday walking street",
  vibeSantitham: "local markets, quieter streets, walkable to Nimman",
  vibeChangKhlan: "Night Bazaar, riverside restaurants, close to everything",
  vibeRiverside: "along the Ping, slower pace, garden houses",
  vibeHangDong: "pool villas, space and mountain views south of town",
  vibeMaeRim: "valley resorts and rice fields north of the city",
  vibeSanSai: "suburban, family houses, near the international schools",
  formConsent: "By sending this form you agree to us contacting you about your enquiry. See our",
  labelEmail: "Email",
  addServicesTitle: "Alongside the management",
  whatYouGet: "What you get",
  notIncluded: "Not included, so there are no surprises",
  vpTitle: "Why owners choose AgentSiam",
  vp1Title: "Permission that keeps you listed",
  vp1Body:
    "We assess your property against the Hotel Act and the non-hotel framework, prepare the documents and file under power of attorney. The permission is what keeps a listing on the platforms, so we do the work rather than leave it with you.",
  vp2Title: "A team in Chiang Mai",
  vp2Body:
    "We live here. We visit the properties, we meet the guests, and we know which buildings permit short stays. When something breaks at 11pm, someone local reads the message.",
  vp3Title: "Numbers before contracts",
  vp3Body:
    "The feasibility study is paid, and it can end in a No-Go. We judge on the conservative case against a real local long-term comparable, not on the optimistic column.",
  vp4Title: "Seven channels, plus your own",
  vp4Body: "Airbnb, Booking.com, Agoda, Expedia, Vrbo, Trip.com and Google Vacation Rentals run from one calendar and one rate plan, so nothing double-books, plus a direct booking site where a booking pays no platform commission. TM30 guest reporting is included.",
  gatesTitle: "The study has to be able to say no.",
  qualifyTitle: "Is your property a fit?",
  mgmtTitle: "What management actually means",
  weDo: "We do this",
  weDont: "We do not",
  reportTitle: "What the report actually looks like",
  reportBody: "Six sections, with the recommendation last rather than first. The figures below are hidden because inventing them would be worse than showing nothing. The real figures are calculated for your property.",
  proofTitle: "Houses we run",
  proofBody: "The houses we run, in Chang Khlan and Mae Rim, looked after by the same team that would look after yours. More houses are joining, one at a time, and only where we can look after them properly.",
  meetTheTeam: "The people who do it",
  faqTitle: "The questions everyone asks",
  startNumbers: "Not sure it is worth doing?",
  lookingToStay: "Looking for a place to stay instead?",
  step1Name: "Feasibility and ROI study",
  step1Meta: "When there is no track record to read",
  step2Name: "Vacation rental permission",
  step2Meta: "For owners who do not hold one yet",
  step3Name: "Vacation rental management",
  step4Name: "Housekeeping and upkeep",
  step4Meta: "When you would rather not run suppliers",
  step5Name: "Interior photography",
  step5Meta: "Before the listing goes live",
  step6Name: "Interior design and upgrades",
  step6Meta: "When the property could earn more than it does",
  step3Meta: "The day-to-day, no lock-in",

  // -- /contact -----------------------------------------------------------
  contactTitle: "Tell us about your property.",
  contactSub: "Four things to start. Everything else we can cover on a call.",
  yourName: "Your name",
  contactWay: "Email, phone or LINE",
  propertyType: "Property type",
  whereIsIt: "Where is it",
  anythingElse: "Anything else (optional)",
  contactMsgHint:
    "Size, bedrooms, whether it is furnished, anything unusual",
  optional: "optional",
  phoneOrLine: "Phone or LINE",
  send: "Send",
  sending: "Sending…",
  whatHappensNext: "What happens next",
  nextStep1: "We read it and reply within two working days.",
  nextStep2: "A call, then a visit to the property if it looks viable.",
  nextStep3: "A written proposal covering only the services your property needs, including where we think you need none of them.",
  businessNote:
    "Asking about business services rather than a property? Write to",

  // -- shared vocabulary --------------------------------------------------
  typeHouse: "House",
  typeTownhouse: "Townhouse",
  typePoolVilla: "Pool villa",
  typeCondoShort: "Condo / apartment",
  bedSuffix: "{n} bed",
  yes: "Yes",
  no: "No",
  areaNimman: "Nimman",
  areaOldCity: "Old City",
  areaSantitham: "Santitham",
  areaChangKhlan: "Chang Khlan",
  areaRiverside: "Wat Ket",
  areaHangDong: "Hang Dong",
  areaMaeRim: "Mae Rim",
  areaSanSai: "San Sai",

  // -- property page ------------------------------------------------------
  checkDatesAndBook: "Check dates and book",
  showAllPhotos: "Show all photos",
  photosOf: "Photos of {property}",
  close: "Close",
  enquireDates: "Enquire about dates",
  whatThisHas: "What this place has",
  whereYoullBe: "Where you'll be",
  goodToKnow: "Good to know",
  houseRules: "House rules",
  checkIn: "Check-in",
  checkOut: "Check-out",
  bedrooms: "Bedrooms",
  bathrooms: "Bathrooms",
  maxGuests: "Max guests",
  guests: "Guests",
  neighbourhood: "Neighbourhood",

  // -- booking panel ------------------------------------------------------
  // Written for this site: the handoff's portal hands booking to a hosted widget, so it
  // has no strings for a calendar, a quote or a request form.
  pickDate: "Select",
  clearDates: "Clear",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  loadingAvailability: "Loading availability…",
  pricing: "Checking the price…",
  night: "night",
  nights: "nights",
  pickDatesHint: "Pick your dates to see the total. {n}-night minimum.",
  minStayError: "The minimum stay is {n} nights.",
  datesUnavailable: "Those dates are not available.",
  requestToBook: "Request to book",
  bookAndPay: "Book now, pay online",
  continueToPayment: "Continue to payment",
  payNow: "Pay",
  paying: "Taking payment…",
  heldNote:
    "Your dates are held while you pay. Card details go straight to our payment provider and are never stored on this site.",
  paidTitle: "Booked.",
  paidBody:
    "Payment received and your stay is confirmed. A receipt is on its way to your email, and we will be in touch before you arrive.",
  requestOnlyNote:
    "We confirm by email, usually the same day. Nothing is charged now.",
  twoWaysNote:
    "Request to book and we confirm by email, usually the same day. Or pay now and your stay is confirmed straight away.",
  firstName: "First name",
  lastName: "Last name",
  sendRequest: "Send request",
  back: "Back",
  requestPrivacyNote:
    "By sending this you agree to us contacting you about your stay. See our",
  requestSentTitle: "Request sent.",
  requestSentBody:
    "We will confirm by email, usually the same day. Nothing has been charged.",
  bookingFailed: "Something went wrong. Please email us at",
  bookingUnavailable:
    "We could not load the calendar just now. Tell us your dates and we will confirm availability and the total for your stay, usually the same day.",

  // -- legal + 404 --------------------------------------------------------
  legalEyebrow: "Legal",
  lastUpdated: "Last updated",
  notFoundEyebrow: "Error 404",
  notFoundTitle: "That page isn't here.",
  notFoundBody: "The link may be out of date, or the address may contain a typo. Try one of these pages instead:",
  notFoundCta: "Tell us what you were looking for",
  backHome: "Back to the homepage",

  // -- search, filters and results (written for this site) ----------------
  where: "Where",
  any: "Any",
  filters: "Filters",
  applyFilters: "Apply",
  clearFilters: "Clear filters",
  removeFilter: "Remove this filter",
  filteringBy: "Filtering by",
  sort: "Sort",
  sort_area: "By neighbourhood",
  sort_price_asc: "Price, lowest first",
  sort_price_desc: "Price, highest first",
  features: "Features",
  fromPrice: "from",
  // A tile for a house listed for enquiry only, where the price would be.
  tileNotOpen: "By enquiry only",
  perNight: "per night",
  perMonth: "per month",
  minStayLabel: "Min. stay",
  oneNight: "1 night",
  nightsCount: "{n} nights",
  forFullMonth: "for a full month",
  priceOnRequest: "Price on request",
  nightMinimum: "{n}-night minimum",
  enquiryTag: "Enquiry",
  cardGuests: "{n} guests",
  cardBedroom: "1 bedroom",
  cardBedrooms: "{n} bedrooms",
  cardBath: "1 bath",
  cardBaths: "{n} baths",
  kmFromOldCity: "{n} km from the Old City",
  inOldCity: "In the Old City",
  oneProperty: "1 place to stay",
  nProperties: "{n} places to stay",
  browseByArea: "Browse by neighbourhood",
  noMatchTitle: "Nothing matches all of that.",
  noMatchRelax: "Drop the {filter} filter and {n} places come back.",
  noMatchRelaxOne: "Drop the {filter} filter and one place comes back.",
  noMatchNothing:
    "Relaxing any one filter would not change it either. Tell us what you are looking for and we will say honestly whether we can help.",
  launchingSoon: "By enquiry",
  cityComingTitle: "{city}, by enquiry only.",
  cityComingBody:
    "Looking for a stay in {city}? Tell us your dates and what you need, and we'll let you know whether we can help.",
  browseChiangMai: "Browse Chiang Mai",
  tellUsWhatYouNeed: "Tell us what you need",
  type_apartment: "Apartment",
  type_townhouse: "Townhouse",
  type_house: "House",
  type_villa: "Villa",
  feature_pool: "Pool",
  feature_rooftop: "Rooftop",
  feature_kitchen: "Full kitchen",
  feature_wifi: "Fast Wi-Fi",
  feature_parking: "Parking",
  feature_workspace: "Workspace",
  feature_washer: "Washing machine",
  feature_pet_friendly: "Pet friendly",
  filter_areas: "neighbourhood",
  filter_types: "property type",
  filter_features: "features",
  filter_bedrooms: "bedrooms",
  filter_bathrooms: "bathrooms",
  filter_guests: "guests",
  filter_dates: "dates",

  destinationsTitle: "Chiang Mai neighbourhoods, honestly described.",
  destinationsIntro:
    "Chiang Mai is small enough to cross in twenty minutes and varied enough that the neighbourhood decides the holiday. Here is what each one is actually like, and what we manage there.",
  areaNoneYet: "By enquiry",
  areaEmptyTitle: "Staying in {area}? Ask us first.",
  areaEmptyBody:
    "Tell us your dates and what you need, and we'll let you know whether we can help.",
  seeEverything: "See everything we manage",
  otherAreas: "Other neighbourhoods",
  searchThisArea: "Search {area}",

  search: "Search",

  showMap: "Show map",
  hideMap: "Hide map",
  mapLabel: "Map of the places to stay",

  allProperties: "All properties",
  footAreas: "Areas we manage",
  footCities: "Cities we cover",
  homeCity: "Chiang Mai",


  // -- local guide --------------------------------------------------------
  // Strings written for this site: the handoff has no guide.
  guideTitle: "Local guide",
  guideIntro: "Places we have been to ourselves, with how long they take to reach.",
  guideCount: "{n} places",
  guideCountOne: "1 place",
  guideFilterCategory: "What for",
  // Labels the food-tag filter row. "Food" rather than "Cuisine": the row holds Bakery,
  // Dessert and Wine as well as Thai and Italian, and none of those is a cuisine.
  guideFilterTags: "Food",
  // The visible label stays one word because it sits in a row beside the drive time and
  // the two directions buttons. guideWebsiteOf is the accessible name, the same split the
  // directions links already make.
  guideWebsite: "Website",
  guideWebsiteOf: "Website for {place}",
  guideFilterArea: "Neighbourhood",
  guideAll: "Everything",
  guideNearby: "Walkable",
  guidePicks: "Our favourites",
  guideWalk: "{n} min walk",
  guideDrive: "{n} min drive",
  guideNoWalk: "Too far to walk",
  guideDirections: "Directions",
  guideDirectionsApple: "Apple Maps",
  guideDirectionsGoogle: "Google Maps",
  guideOutsideAreas: "Further out",
  guideEmpty: "Nothing matches that combination.",
  guideClear: "Clear filters",
  guideShowMore: "Show {n} more",
  guideFrom: "Times are from {property}.",
  guideBookDirect: "Book direct with us",
  guideBookDirectSub: "Same hosts who wrote this guide.",
  guideAskTitle: "Talk to the AgentSiam local guide",
  guideAskBody: "Ask us anything about Chiang Mai, or about staying here.",
  guideAskCta: "Message us on WhatsApp",
  guideAskPrefill: "Hello AgentSiam, I am reading your local guide and have a question.",
  guideAskDismiss: "Not now",
  guideReach: "{a} places within a 5-minute drive, {b} within 10, and {c} within a 15-minute walk.",
  guideFavSub: "Where we go ourselves, nearest first.",
  guideBasicsTitle: "Your first night",
  guideBasicsSub: "Groceries, cash and a pharmacy: the nearest of each.",
  guideDayTitle: "A day from the door",
  guideDaySub: "Morning, afternoon and evening, all within walking distance.",
  guideMorning: "Morning",
  guideAfternoon: "Afternoon",
  guideEvening: "Evening",
  guideEverything: "Everything in the guide",
  guidePrint: "Print or save as PDF",
  guideTitleFor: "Around {property}",
  guideJump: "Jump to",
  // -- page metadata ------------------------------------------------------
  //
  // Titles and descriptions were English in every locale until 18/08/2026: each
  // generateMetadata hardcoded a literal while the body copy was fully translated, so
  // hreflang pointed three URLs at each other and two of them showed an English snippet
  // in search results. These keys are what the pages read now.
  //
  // Area names are deliberately not translated. They render as English on the page
  // itself (they come from AREAS, which has no locale axis), so a translated name in the
  // snippet would not match what the visitor lands on.
  metaHomeTitle: "AgentSiam | Stays in Chiang Mai, by the night or the month",
  metaHomeDesc: "Book a privately owned home in Chiang Mai direct, by the night or the month. One team on the ground, looking after every house we list.",
  metaHowTitle: "Vacation rental management in Chiang Mai",
  metaHowDesc: "Vacation rental management in Chiang Mai as a Plus or Hands-off package, with a feasibility study, permission, photography and design chosen to suit your property.",
  metaMgmtTitle: "Short-term rental management in {city}",
  metaMgmtDesc: "Feasibility, vacation rental permission and management for short-term rentals in {city}, delivered from our Chiang Mai team.",
  mgmtEyebrow: "For owners",
  mgmtHeroTitle: "Short-term rental management in {city}",
  mgmtHeroSub: "The same three services we run in Chiang Mai, available in {city} by enquiry. Take the ones your property needs.",
  mgmtServicesTitle: "What AgentSiam does",
  mgmtScopeTitle: "How we work in {city}",
  mgmtCtaTitle: "Thinking about short-term letting in {city}?",
  mgmtHowLink: "See how it works",
  metaPropertiesTitle: "Places to stay in Chiang Mai",
  metaPropertiesDesc:
    "Houses we run and privately owned homes in Chiang Mai. Filter by neighbourhood, type and size, then book direct or ask about your dates.",
  metaLotusTitle: "Lotus House Chiang Mai, a townhouse near the Night Bazaar",
  metaLotusDesc:
    "A three-storey townhouse with a rooftop terrace in Chang Khlan, Chiang Mai. Two king bedrooms, two bathrooms, a full kitchen and space for four guests.",
  metaGuideTitle: "{property} local guide",
  metaGuideDesc:
    "{n} places around {property} in Chiang Mai, chosen by the hosts, with walking and driving times.",
  metaDestinationsTitle: "Chiang Mai neighbourhoods",
  metaDestinationsDesc: "Chiang Mai neighbourhood by neighbourhood: Nimman, Old City, Santitham, Chang Khlan, Wat Ket, Hang Dong, Mae Rim, Pa Daet and more, and what each is like.",
  metaAreaTitle: "Staying in {area}, Chiang Mai",
  metaAreaDesc:
    "{area}: {vibe}. What the neighbourhood is like, and the places we manage there.",
  metaContactTitle: "Contact",
  metaContactDesc:
    "Looking for a place to stay in Chiang Mai, or own a property there? Tell us which, and a person replies.",
  metaBusinessTitle: "Business services",
  metaBusinessDesc:
    "For businesses entering Thailand: company setup and compliance, OEM and supply chain, ecommerce launch on LINE, TikTok, Shopee and Lazada, and growth.",
  metaTermsTitle: "Terms and conditions",
  metaTermsDesc:
    "The terms covering AgentSiam's feasibility study, vacation rental permission and short-term rental management services, and use of this website.",
  metaPrivacyTitle: "Privacy policy",
  metaPrivacyDesc:
    "How AgentSiam collects, uses and stores the information you send through this site, and the rights you have over it under Thailand's PDPA.",
  addressAfterBooking: "We send the exact address when your booking is confirmed.",
  adults: "Adults",
  children: "Children",
  childrenNote: "Everyone counts toward the maximum, whatever their age.",
  whatThisPlaceIsNot: "Limits to know before booking",
  childSupervision: "Toddlers need supervision on the stairs and the roof terrace.",
  outdoorCamera: "There is one security camera, outdoors at the front parking gate, facing away from the house and covering the approach only. No cameras inside.",

  // -- accessible names for chrome and controls ----------------------------
  // Two navigation landmarks per page once a breadcrumb is on it, so both need names.
  mainNav: "Main",
  // The wordmark's link. It went out as "AgentSiam — Guests" on every page, which named a different destination than the one it goes to.
  homeLink: "AgentSiam — home",
  breadcrumbLabel: "Breadcrumb",
  // The verb only. The photo's own description is a separate lang="en" span in photo-gallery.tsx,
  // not spliced into this string, because an aria-label cannot mark part of itself as English.
  openPhoto: "Open photo",
  newTab: "opens in a new tab",
  // {app} is Google Maps or Apple Maps, {place} the place name. Eighteen identical "Google Maps" links on one screen is a link list nobody can use.
  directionsTo: "{app} directions to {place}",
  filtersPanel: "Filter properties",
  guideFilterPicks: "Shortlist",

  // -- property page: amenities, location, guest questions -----------------
  // Three of the seven features on Lotus House had no label, so they were dropped from the JSON-LD silently and could not be rendered on the page at all.
  feature_smart_tv: "Smart TV",
  feature_safe: "In-room safe",
  feature_soaking_tub: "Rooftop soaking tub",
  // {area} and {type}. The spec asks the eyebrow to name the neighbourhood and the exact property noun, because the noun is the fastest way to tell a townhouse from a condo.
  propertyEyebrow: "{area} · {type}",
  gettingAround: "Getting around",
  // The minutes come from GUIDE_DISTANCES, routed per property. Saying so is the source-in-the-same-unit rule.
  gettingAroundBody: "Walking and driving times from the {place} a few minutes from the house, on the same routes the guide uses.",
  minWalk: "{n} min walk",
  minDrive: "{n} min drive",
  // The guide had no inbound link from anywhere on the site. 109 places, reachable only from the sitemap.
  guideCardTitle: "The local guide",
  guideCardBody: "{n} places around the house, chosen by the hosts, with walking and driving times. Coffee, street food, temples, markets and the places we send friends to.",
  guideCardLink: "Open the local guide",
  guestFaqTitle: "Before you book",
  gq1: "What time is check-in?",
  // Times are property.checkIn / checkOut, interpolated. Nothing is promised about early arrival because nothing about it is known here.
  ga1: "Check-in from {in}, check-out by {out}. If your flight lands outside those hours, message us and we will tell you what is possible on your dates.",
  gq2: "Is there parking?",
  ga2: "Gated parking for one car. Motorbike rental can be arranged before you arrive.",
  gq3: "Can I bring a pet?",
  ga3: "No, on any stay.",
  gq4: "How many people can stay?",
  ga4: "{n}. Everyone counts toward that, whatever their age.",
  gq5: "What is the shortest stay?",
  ga5: "{n} nights. Some dates carry a longer minimum, and the calendar says so when they do.",
  gq6: "When do I get the address?",
  ga6: "When your booking is confirmed. The listing shows the neighbourhood only, and the confirmation carries the exact address, the Grab address, and how to find the door.",
  gq7: "What happens if I need to cancel?",
  // A summary of the cancellation policy, whose binding words are the cx* keys below. Its day boundaries must match cxRule1 to cxRule3.
  ga7: "Direct bookings are fully refundable 30 days or more before check-in, 50% refundable from 7 to 29 days before, and not refundable fewer than 7 days before. The full terms are on our Terms & Conditions page and are shown before you pay. If you book through our team, we'll confirm the cancellation terms for your stay in writing before you book.",
  // -- Direct-booking cancellation policy and guest confirmation email. Wording changes bump CANCELLATION_POLICY_VERSION in src/lib/cancellation-policy.ts.
  cxTitle: "Cancellation",
  cxIntro: "The following cancellation terms apply to direct bookings.",
  cxOverride: "If different terms are stated in your booking confirmation, those terms apply instead.",
  cxRule1: "Cancel 30 days or more before check-in: full refund, less any bank or card fee already charged.",
  cxRule2: "Cancel fewer than 30 days, but at least 7 days, before check-in: 50% refunded.",
  cxRule3: "Cancel fewer than 7 days before check-in, or do not arrive: no refund.",
  cxRebookTitle: "If we rebook your cancelled nights, we refund the amount recovered.",
  cxRebookBody: "If you cancel, we will offer those nights to other guests. If any are rebooked, we will refund the amount recovered for those nights, less a THB 1,000 rebooking fee. Your total refund, including any refund under the rules above, will not exceed what you paid. The fee is deducted only from an additional refund following rebooking; it does not reduce any refund due under the rules above.",
  cxChangeTitle: "Changing your dates:",
  cxChangeBody: "contact us before check-in. We can move your booking if the new dates are available at the same rate. We will confirm any change in writing.",
  cxGoodwill: "If exceptional circumstances affect your stay, write to hi@agentsiam.com before check-in and tell us what has happened. We review each request personally and may offer a refund or a change of dates beyond the terms above. This is considered case by case and is not guaranteed. We will confirm our decision in writing.",
  cxAccept: "I have read and accept the cancellation terms above.",
  cxAccepted: "You accepted these cancellation terms.",
  // The email a guest gets when a booking request arrives. It must never read as a confirmation.
  grSubject: "We have your booking request for {property}",
  grIntro: "Thank you. We have received your request. It is not confirmed yet, and nothing has been charged. We will confirm by email, usually the same day.",
  grTotal: "Price for your stay",
  grReference: "Request reference",
  geSubject: "Your stay at {property} is confirmed",
  geIntro: "Thank you. Your payment has been received and your stay is confirmed. We will be in touch before you arrive.",
  geArrival: "Check-in",
  geDeparture: "Check-out",
  geNights: "Nights",
  geGuests: "Guests",
  gePaid: "Paid",
  geReference: "Booking reference",
  geTermsLead: "The cancellation terms you accepted, version {version}:",
  geReply: "Reply to this email with any question.",
  // A guest with a question and no dates had nowhere to go: the booking button needs dates, and /contact sends guests back here.
  askTitle: "Still have a question?",
  askBody: "Write to us about this house. A person answers, usually the same day.",
  askEmail: "Email us about this house",
  // The subordinate cross-link to the other audience. Plain text, never a second primary CTA.
  ownerReentry: "Own a place like this in Chiang Mai?",
  ownerReentryLink: "See how management works",
  approxPin: "The pin is approximate until your booking is confirmed.",

  // -- orientation anchors on the property page ----------------------------
  // Short labels for the six guide rows the orientation block measures against. The rows carry full registered names, which are right in a directory of 109 places and wrong in a six-line list.
  anchorShop: "Nearest shop",
  anchorMarket: "Kad Kom local market",
  anchorNightBazaar: "Night Bazaar",
  anchorWalkingStreet: "Sunday Walking Street",
  anchorOldCity: "Old City, Wat Phra Singh",
  anchorAirport: "Airport terminal",

  // -- sticky booking bar --------------------------------------------------
  // The mobile bar's link into the panel. Short on purpose: it sits beside a price in a 390px row.
  checkAvailability: "Check dates",

  // -- business services and city pages ------------------------------------
  // /business-services hero. The page is footer-linked only and stays that way.
  bsEyebrow: "Consulting · entering the Thai market",
  bsHeroTitle: "Consulting work, alongside the rentals.",
  bsHeroSub: "Planning to enter the Thai market? Tell us what you're working on. We'll help you decide which of our four services you need, if any.",
  bsCtaPrimary: "Tell us what you are planning",
  bsCtaSecondary: "How an engagement starts",
  // Cross-line plain-text route out to the owner page, one tier below the CTA pair.
  bsRentalNote: "Here about renting out a property instead?",
  bsPillarsTitle: "The four areas we work in",
  bsPillarsIntro: "Each one is a scope of work rather than a package. Take only the ones your project needs, and where it needs none of them we will say so.",
  // Marks a deliberate gap. Nothing behind this label is a capability claim.
  bsPendingLabel: "On request",
  bsLimitLabel: "What this is not",
  bsPillar1Hook: "Structured and compliant from day one.",
  bsPillar1Name: "Business Setup & Compliance Advisory",
  bsPillar1Body: "We coordinate company registration, licensing and tax setup with legal and accounting partners, so the paperwork is right before you open rather than fixed after an inspection.",
  bsPillar1Get1: "Company registration coordinated end to end with a licensed Thai partner.",
  bsPillar1Get2: "The licences and permits your activity actually requires, identified before you commit to premises or staff.",
  bsPillar1Get3: "Tax registration and a working accounting arrangement, set up with an accounting partner.",
  bsPillar1Pending: "We send the document checklist and timeline for your company structure on request.",
  bsPillar1Limit: "We coordinate the work and stay in the room for it. We are not a law firm or an accounting firm, and we do not give legal or tax advice ourselves.",
  bsPillar2Hook: "From product idea to market-ready goods.",
  bsPillar2Name: "OEM & Supply Chain Enablement",
  bsPillar2Body: "We help you find and vet manufacturers, manage sampling, and get production ready inside Thailand's manufacturing ecosystem.",
  bsPillar2Get1: "A shortlist of manufacturers found and vetted against your product, not a directory export.",
  bsPillar2Get2: "Sampling managed through the rounds it takes to reach a sample you approve.",
  bsPillar2Get3: "The production and supply steps prepared, so the first real order can be placed.",
  bsPillar2Pending: "Ask us about our experience in your product category.",
  bsPillar2Limit: "We do not manufacture, and we do not buy, hold or resell your stock. The supply agreement is between you and the factory.",
  bsPillar3Hook: "Live on LINE, TikTok, Shopee, Lazada.",
  bsPillar3Name: "Ecommerce & Local Platform Launch",
  bsPillar3Body: "We set up your store, connect local payment methods, and localize content for the platforms Thai shoppers actually use.",
  bsPillar3Get1: "Your store opened on the platforms that matter for your category, rather than on all of them at once.",
  bsPillar3Get2: "Thai payment methods connected, so a local buyer can pay the way they normally pay.",
  bsPillar3Get3: "Product content written and laid out in Thai for each platform, not translated once and pasted everywhere.",
  bsPillar3Pending: "Ask us which platforms suit your product category and what they cost to run.",
  bsPillar3Limit: "This is launch work. Day-to-day selling, customer service and order fulfilment stay with your team unless we agree otherwise in writing.",
  bsPillar4Hook: "Strategy connected to execution.",
  bsPillar4Name: "Growth, Marketing & Operations Integration",
  bsPillar4Body: "Localized branding and marketing, wired into the operational workflows that actually run day to day.",
  bsPillar4Get1: "Brand and messaging adapted for a Thai audience rather than translated from your home market.",
  bsPillar4Get2: "A marketing plan per channel, saying what each channel is for and how it will be judged.",
  bsPillar4Get3: "The handover points between marketing and operations written down, so an enquiry does not stop at the boundary.",
  bsPillar4Pending: "What we report back, and how often, is agreed with you at the start.",
  bsPillar4Limit: "We build the plan and connect it to your workflows. We do not take over your team, and we do not run your operations for you.",
  bsStartTitle: "How an engagement starts",
  bsStep1Title: "You write to us",
  bsStep1Body: "Tell us what you are planning, where you are starting from, and what is already decided. The address for business enquiries is on the contact page.",
  bsStep2Title: "We come back to you and set up a call",
  bsStep2Body: "The first thing we work out on that call is which of the four areas your project actually needs, and which of them it does not.",
  bsStep3Title: "What happens after that",
  // Deliberate gap. There is no agreed consulting intake process to publish.
  bsStep3Body: "After the call we scope, stage and quote the work for your case. Every engagement differs, so you get a written plan made for you rather than a standard sequence.",
  bsPriceNote: "Nothing on this page carries a price. Work is quoted against the scope once there is one.",
  bsCloseTitle: "Planning something in Thailand?",
  bsCloseBody: "Tell us what you are building and where you are starting from. If the work is outside what we do, we will say so rather than take it on.",
  bsEmailCta: "Email us directly",
  // /management/[city] hero. Replaces the wording that said three services when there are six. {city} is the English city name.
  mgmt2HeroSub: "The same services we run in Chiang Mai, available in {city} when the work comes. Take the ones your property needs and leave the rest.",
  mgmt2ServicesIntro: "A menu, not a fixed path. Six services. Neither the study nor the permission is a step you have to pass before the next one, and we will tell you which ones apply to your property.",
  mgmt2Svc1Body: "A site visit, a written analysis and an hour on a call going through it. We model the property against real comparables and end on a straight Go or No-Go. A projection is not a promise, so we show you the conservative case and judge on that one.",
  mgmt2Svc2Body: "Short-stay letting in Thailand is governed by the Hotel Act and the non-hotel accommodation framework. We assess what the property is allowed to do, prepare the documents and file under power of attorney. We handle the application. We cannot guarantee the government's decision, and the route differs for a condominium, where the building's own written permission is the basis rather than the exemption.",
  mgmt2Svc3Body: "Listings across the main OTA channels, a direct booking site so not every night pays commission, channel and rate management, guest communication, review management, and compliance upkeep including TM30 reporting.",
  mgmt2AlsoIntro: "These three run alongside management rather than in front of it. Take them with it, or on their own.",
  mgmt2Svc4Body: "Cleaning after each checkout, laundry, supplies and repairs, supplied by us. Each clean is a fixed price set for your property and each repair is charged as a separate job, all on one monthly invoice.",
  mgmt2Svc5Body: "Interior and exterior photography, shot and edited to the standard the channels reward. Photography is the single biggest lever on how a listing performs.",
  mgmt2Svc6Body: "Where the numbers are held back by the property itself rather than by the listing, we advise on what to change, what it would cost, and whether the return justifies it.",
  mgmt2Fees: "Fees are quoted per property.",
  mgmt2Scope1: "Our home market is Chiang Mai. That is where the team, the District Office relationship and the properties we run are. We take on work in {city} by enquiry, and it is delivered by the Chiang Mai team.",
  mgmt2Scope2: "Our team is based in Chiang Mai. We consider work in {city} individually and agree the scope and arrangements before taking it on. If you need a co-host with staff based in {city} full time, tell us at the start and we will say plainly whether we are the right fit.",
  mgmt2Scope3: "What travels is the work itself: the feasibility model, the licensing route, the channel and rate management, the compliance upkeep. That is most of it, and the study will tell you honestly whether the numbers work before you commit to anything.",
  mgmt2CtaBody: "Tell us what the property is and what it is doing now. If a study would genuinely tell you something your own numbers do not, we will say so, and it ends in a Go or a No-Go we are willing to hand you.",
  // Subordinate cross-audience route out. Plain text, never a second primary CTA.
  mgmt2GuestLink: "See the places we manage in Chiang Mai",

  // -- neighbourhood pages -------------------------------------------------
  // Section heading above the 2-3 paragraph description of the neighbourhood.
  areaWhatTitle: "What it is like",
  // Section heading above the places pulled from GUIDE_PLACES for this area.
  areaGuideTitle: "Places nearby, from our guide",
  areaGuideShowAll: "Show all {n} places",
  // Says where the notes come from. The guide comments are English in all three locales because the source sheet is English, so the Thai and Chinese say so.
  areaGuideSub: "From the guide we write for our own guests. The note under each place is the host's own.",
  // Link out to the local guide filtered to this area.
  areaWhoTitle: "Who it suits",
  // Marks the block as judgement, not fact.
  areaWhoNote: "Judgement rather than fact. This is how we answer a guest who asks us to choose between neighbourhoods.",
  // Shown on the three areas with no entries in the guide dataset. Marks the description above as general rather than checked.
  areaUnsourced: "This is a general overview; our guest guide does not yet cover this neighbourhood in detail. Contact us with any questions and we'll help where we can.",
  areaCloseTitle: "Not sure this is the right neighbourhood?",
  areaCloseBody: "Tell us who is travelling and what you want inside a ten minute walk. We will say which part of Chiang Mai fits, and we answer on the trip rather than on what we would rather fill.",
  // Index card line: how many guide places sit in this area.
  areaGuideCount: "{n} places in our guide",
  areaGuideCountOne: "1 place in our guide",
  areaGuideCountNone: "Local tips on request",
  areaIndexCloseTitle: "None of them quite right?",
  areaIndexCloseBody: "Tell us the trip rather than the neighbourhood. We answer with what actually fits, rather than with what we would rather sell you.",
  // Owner-facing cross-link at the foot of the index. Owner register, so Thai takes ท่าน.
  areaOwnerCross: "Own a property in one of these neighbourhoods?",
  areaNimmanP1: "Nimmanhaemin Road and the numbered sois that run off it. Coffee is close to a local industry here, most cafés are half full of people working, and the lower sois hold the roasters, design shops and restaurants that open late.",
  areaNimmanP2: "It sits west of the Old City, next to the university, with Doi Suthep behind it. Maya and One Nimman anchor either end. Reaching the moat is a ten minute drive or a long flat walk, which is the trade this neighbourhood asks you to make.",
  areaNimmanP3: "Our local guide holds only three places in Nimman. That is a limit of the guide rather than of the neighbourhood: it was written outwards from a house in Chang Khlan and covers what our own guests walk to. Read the list below as our notes, not as a survey.",
  areaNimmanSuitA: "Working trips: reliable Wi-Fi, cafés that tolerate a laptop for three hours, co-working within walking distance.",
  areaNimmanSuitB: "Stays of a week or more, where going back to the same coffee place matters more than being beside the temples.",
  areaNimmanSuitC: "Eating and drinking without ordering a ride first.",
  areaNimmanNot: "Less suited to a short first visit built around the Old City, which is a ride away at the end of every evening.",
  areaOldCityP1: "The square kilometre inside the moat, and the streets immediately around it. Wat Phra Singh, Wat Chedi Luang and Wat Chiang Man all sit within twenty minutes of each other on foot, which is why most first visits to Chiang Mai are spent here.",
  areaOldCityP2: "Sunday evening is the Sunday Walking Street, when Ratchadamnoen closes to traffic end to end. Saturday evening is the Wua Lai street, just outside the south moat. Both are worth planning around, in either direction: some guests book for them and some book to avoid them.",
  areaOldCityP3: "After dark some lanes are loud and some are silent, and sometimes it is the same lane. Our guide has more entries here than anywhere except Chang Khlan, and they lean towards temples, museums and small bars.",
  areaOldCitySuitA: "A first visit, where walking distance to the temples decides how the days are spent.",
  areaOldCitySuitB: "Short stays: three or four nights, no vehicle, no fixed plan.",
  areaOldCitySuitC: "Travellers who want the Sunday market on the doorstep rather than a ride away.",
  areaOldCityNot: "Less suited to a long stay with a car. Parking inside the moat is genuinely difficult and the lanes are narrow.",
  areaSantithamP1: "North of the moat and east of Nimman, Santitham is where a lot of people who live in Chiang Mai actually live. Food is cheap and good, the markets are for residents rather than visitors, and the rents behind that are why the cafés have not taken the whole street.",
  areaSantithamP2: "Nimman is fifteen to twenty five minutes on foot from most of it, and the Old City is a short ride. Our guide holds two places here, so the description above comes from the neighbourhood's own character rather than from notes we have written down.",
  areaSantithamSuitA: "Longer stays where the daily cost of eating shows up in the budget.",
  areaSantithamSuitB: "Guests who want Nimman nearby without paying Nimman prices.",
  areaSantithamSuitC: "Anyone comfortable in a neighbourhood that is not arranged around visitors.",
  areaSantithamNot: "Less suited to a short first visit. Little here is a sight, and the walk to the moat is not a pleasant one at midday.",
  areaChangKhlanP1: "The strip between the south east corner of the Old City and the Ping, built around the Night Bazaar, which trades every evening of the year. Behind the bazaar it turns residential fast: lanes of houses, the wet market at Kad Kom, and small kitchens that open at six in the morning.",
  areaChangKhlanP2: "This is where we manage, and the part of Chiang Mai we know in more detail than any other. The guide we write for our own guests holds more entries here than in the other seven neighbourhoods combined, from the nearest pharmacy to the khao soi place people queue at.",
  areaChangKhlanP3: "Khlong Mae Kha, the canal running through it, has been reopened as a walkway and has changed the character of the blocks it passes. The hotels on the main road bring traffic, and with it the gyms, spas and pools that sell day passes.",
  areaChangKhlanSuitA: "Guests who want the Old City and the river both inside walking distance.",
  areaChangKhlanSuitB: "Anyone who eats where the neighbourhood eats rather than where the guidebooks point.",
  areaChangKhlanSuitC: "Stays where the Night Bazaar is the point, or where late food matters.",
  areaChangKhlanNot: "Less suited to guests who want quiet at all hours. Chang Khlan Road is a main road, and the blocks nearest the bazaar do not go quiet early.",
  areaRiversideP1: "The east bank of the Ping and the lanes behind it. Wat Ket is the old quarter here, and this is the part of the city where the pace drops without you having to leave it: teak houses, gardens, a couple of galleries, restaurants facing the water.",
  areaRiversideP2: "Our guide's entries here are mostly coffee, one temple and places to eat by the water. Crossing a bridge puts you at the Night Bazaar in about ten minutes on foot, and inside the moat in about twenty five.",
  areaRiversideP3: "It is a narrow neighbourhood. Streets one row back from the water read as ordinary city rather than riverside, so the difference between an address that faces the river and one that does not is a real one.",
  areaRiversideSuitA: "Couples and slower trips built around long meals rather than a list of sights.",
  areaRiversideSuitB: "Guests who want the centre reachable on foot but not outside the window.",
  areaRiversideSuitC: "Anyone who would rather have a garden than a lift and a lobby.",
  areaRiversideNot: "Less suited to travellers with no plan for the evening. Choice thins out quickly a few streets back from the water.",
  areaHangDongP1: "South west of the city, past the airport, where the land opens out. Most of Chiang Mai's pool villas are here: single storey houses on their own plots, mountain on one side and rice on the other, with enough between neighbours that the pool is genuinely private.",
  areaHangDongP2: "It works on the assumption that you drive. There is no walkable centre in the way the Old City has one, and a ride into town is twenty to thirty minutes depending on the hour. Ban Tawai, the handicraft village, and the weekend markets around it are why a lot of visitors come out this way.",
  areaHangDongSuitA: "Families and groups who want a pool, a kitchen and rooms that are not stacked on top of each other.",
  areaHangDongSuitB: "Anyone renting a car or a motorbike in any case.",
  areaHangDongSuitC: "Stays where the house is the holiday rather than the base for one.",
  areaHangDongNot: "Less suited to a trip without a vehicle. Every errand becomes a booked ride, and the fares add up faster than the villa saves.",
  areaMaeRimP1: "North of the city along the 107 and then up into the valley. Resorts, gardens, elephant camps and rice fields, with the road climbing gently the whole way. Temperatures run a degree or two below the city and the air is usually better for it.",
  areaMaeRimP2: "It is a district rather than a neighbourhood: two addresses several kilometres apart both say Mae Rim, and what a stay is like depends almost entirely on which side of the road it is on and how far up the valley. Nothing here is walkable to anything else.",
  areaMaeRimSuitA: "Stays where quiet, green and cool are the point rather than being close in.",
  areaMaeRimSuitB: "Guests with a car, or a property that runs its own transport.",
  areaMaeRimSuitC: "The second half of a trip, after the city has been walked.",
  areaMaeRimNot: "Less suited to anyone who needs the city daily. The drive back in is forty minutes in the wrong part of the day.",
  areaSanSaiP1: "North east of the city, on the way to the ring road and the international schools. Suburban in the plain sense: housing estates, family houses with gardens, supermarkets rather than markets, and a lot of residents who drive into Chiang Mai every morning.",
  areaSanSaiP2: "It is somewhere people live rather than somewhere people visit, which is the honest description and also the appeal for a long stay. The city is fifteen to twenty five minutes by car, and the airport is on the far side of it.",
  areaSanSaiSuitA: "Families relocating, or trying the city for a season before committing.",
  areaSanSaiSuitB: "Long stays where a garden, a car park and a supermarket matter more than nightlife.",
  areaSanSaiSuitC: "Guests with children at one of the international schools nearby.",
  areaSanSaiNot: "Less suited to a short holiday. There is very little to walk to, and everything you came to Chiang Mai for is a drive away.",

  // -- neighbourhood pages, second pass ------------------------------------
  // Supersedes areaUnsourced. Same copy, with the neighbourhood name interpolated from areaChangKhlan rather than spelled out inside the sentence: the Chinese transliteration in the first pass did not match the one the dictionary already uses.
  areaUnsourcedFrom: "This is a general overview; our guest guide does not yet cover this neighbourhood in detail. Contact us with any questions and we'll help where we can.",
  // Supersedes areaNimmanP3.
  areaNimmanGuide: "Our local guide holds only three places in Nimman. That is a limit of the guide rather than of the neighbourhood: it was written outwards from a house in {area} and covers what our own guests walk to. Read the list below as our notes, not as a survey.",
  // Supersedes areaOldCityP3.
  areaOldCityGuide: "After dark some lanes are loud and some are silent, and sometimes it is the same lane. Our guide has more entries here than anywhere except {area}, and they lean towards temples, museums and small bars.",
  // Supersedes areaSantithamP1.
  areaSantithamWhere: "North of the moat and east of Nimman, {area} is where a lot of people who live in Chiang Mai actually live. Food is cheap and good, the markets are for residents rather than visitors, and the rents behind that are why the cafés have not taken the whole street.",
  // Supersedes areaSanSaiP2.
  areaSanSaiLiving: "{area} is somewhere people live rather than somewhere people visit, which is the honest description and also the appeal for a long stay. The city is fifteen to twenty five minutes by car, and the airport is on the far side of it.",
  // Supersedes areaChangKhlanNot. The road is named after the neighbourhood, so the name comes from the same key the rest of the site uses.
  areaChangKhlanRoad: "Less suited to guests who want quiet at all hours. {area} Road is a main road, and the blocks nearest the bazaar do not go quiet early.",

  // -- property search -----------------------------------------------------
  // Eyebrow above the results count on /properties.
  psEyebrow: "Places to stay",
  // Sits under the h1 count. Names the two offers the grid holds; each tile says which it is.
  psSubhead: "Houses we run, and privately owned homes we introduce you to. Each one says which.",
  // Ends the chip row. Clears the filters only, never the city, dates or sort.
  psClearAll: "Clear all",
  // Guest-count chip, and the guests entry in the Filtering by line.
  psGuestsN: "{n} guests",
  // Closing CTA at the foot of /properties.
  psCtaTitle: "Not seeing the right place?",
  psCtaBody: "Tell us your dates and what matters to you. We'll check what's available and send prices for your dates.",
  psOwnerCta: "See how it works for owners",

  // -- booking panel: states, errors, calendar labels, hero search ---------
  // The pricing call 5xx'd or the network dropped. Deliberately NOT 'not available' -- we do not know that.
  bkQuoteFailed: "We could not check the price just now.",
  bkQuoteFailedHint: "You can still send a request. We check the price again before we reply.",
  bkTryAgain: "Try again",
  bkPriceTotal: "Total",
  // Labelled as an average on purpose: length-of-stay pricing means the total is not rate x nights.
  bkPriceAverage: "{price} average per night",
  bkPriceNote: "This is the price for your whole stay. It can differ from the nightly rates above, because longer stays are priced differently.",
  // Shown when the calendar has been clamped at maxStay, before any quote is asked for.
  bkLongStayNote: "{n} nights is the longest stay you can book online. For longer, email us and we will arrange it.",
  bkEmailUs: "Email us",
  // Per-night minimum from the live calendar, not the property default.
  bkMinStayOnDate: "Check-in on {date} needs at least {n} nights.",
  // Announced in the live region after the first date is picked.
  bkPickedCheckIn: "Check-in {date} selected. Now pick your check-out date.",
  bkPickedRange: "{from} to {to} selected. {n} nights.",
  bkPickedRangeOne: "{from} to {to} selected. 1 night.",
  // sr-only table caption. The month and year exist nowhere else in the table's accessible name.
  bkCalendarCaption: "Availability in {month}",
  bkCalendarReady: "Availability loaded. Pick your check-in date.",
  bkDayTaken: "{date}, already booked",
  bkDayCheckIn: "{date}, your check-in",
  bkDayCheckOut: "{date}, your check-out",
  bkRequired: "required",
  bkFieldRequired: "Please fill this in.",
  bkEmailInvalid: "Please enter an email address we can reply to.",
  // The guest changed something while the form was open and the dates stopped being bookable.
  bkFormStale: "These dates cannot be booked right now. Please pick your dates again above.",
  bkPickAgain: "We have refreshed the calendar. Please pick your dates again. What you typed is saved.",
  bkErrDatesTaken: "Those dates were taken while you were filling this in.",
  bkErrUnavailable: "Those dates are no longer available.",
  bkErrRateLimited: "That is a lot of attempts from this connection.",
  bkRetryInMinutes: "Please try again in about {n} minutes.",
  bkRetryInAMinute: "Please try again in about a minute.",
  bkOrEmailUs: "Or email us at",
  bkErrQuoteFailed: "We could not check those dates just now.",
  bkErrBadContact: "Please check your name and email address.",
  bkErrPastArrival: "That check-in date has passed. Please pick again.",
  bkErrNotConfigured: "Booking is unavailable right now.",
  bkErrMaxGuests: "This house sleeps up to {n} guests.",
  bkErrMaxStay: "Stays longer than {n} nights are arranged by email.",
  bkErrTooFarAhead: "We take bookings up to {n} months ahead. Please email us for dates further out.",
  bkReference: "Reference",
  bkYourStay: "Your stay",
  bkWeWillEmail: "We will email {email}.",
  bkAmountPaid: "Amount paid",
  bkCheckInFrom: "Check-in from {time}",
  bkCheckOutBy: "Check-out by {time}",
  bkWhatNext: "While you wait",
  bkAskUs: "Ask us a question",
  bkHoldNote: "Your dates are held for {n} minutes while you pay.",
  bkResumePayment: "Resume payment",
  // Backing out of Stripe does not release the hold, so a second checkout would be refused by our own hold. Resume instead.
  bkResumeNote: "Your dates are still held. Carry on where you left off.",
  bkConfirmingPayment: "Checking your payment…",
  bkPaymentUnconfirmed: "We could not confirm your payment here. Please do not pay again. We will email you as soon as it is confirmed.",
  bkPaymentNotTaken: "That payment did not go through, and nothing was charged. You can try again.",
  bkPastCheckIn: "Check-in cannot be in the past.",
  bkCheckOutAfter: "Check-out must be after check-in.",
  bkFewerGuests: "Fewer guests",
  bkMoreGuests: "More guests",
  bkGuestsSelected: "{n} guests",
  bkOneGuestSelected: "1 guest",

  // -- booking panel, second pass ------------------------------------------
  // Heading for the state where the guest came back from a redirect payment and Stripe would not tell us what happened. Never a tick, never 'paid'.
  bkUnconfirmedTitle: "We are still checking your payment.",

  // -- booking panel, payment note -----------------------------------------
  // Paired with bkHoldNote when the hold window is known, so the two sentences do not both say the dates are held.
  bkCardNote: "Card details go straight to our payment provider and are never stored on this site.",

  // -- guide translation state ---------------------------------------------
  // The guide was 551 English text nodes on /th with no note at all: place names,
  // categories and the hosts' own comments all came from an English sheet that is never
  // hand-edited. Its own note rather than the site-wide one, which names property
  // descriptions and legal pages and does not describe this page.
  //
  // Categories came out of this note when they were translated: they are a closed set of
  // fifteen values in guide-vocabulary.json, not sheet prose, so there is nothing left to
  // disclose about them. Place names and the hosts' notes still come from the sheet as
  // written, and the note names those two and nothing else.
  guidePendingNote: "Place names and the hosts' notes on this page are written in English by the hosts. The walking and driving times work in any language.",

  // -- contact form states -------------------------------------------------
  // The success and error states were hardcoded English on the owner conversion point: a Thai owner who submitted successfully was answered with "Got it."
  ctSentTitle: "Got it.",
  ctSentBody: "Our team will go through the details and get back to you, usually the same day and within two working days at the latest. If it is urgent, write to",
  // {email} is interpolated so the address stays in one place and renders as a mailto link, not as plain text a phone user has to transcribe.
  ctErrorGeneric: "Something went wrong at our end. Please email {email}.",
  ctErrorNetwork: "We could not reach the server. Check your connection and try again, or email {email}.",
  ctCondoNote: "We check for written approval from your building before listing a condo for short stays.",
  // The old label said "Anything else (optional)" on a field the form marks required, so the browser blocked submission on a field the label called optional. The same key is correct as a placeholder on the booking form, which is how the mismatch got in.
  ctMessageLabel: "Anything else",
  ctRequired: "required",

  // -- Lotus House copy, moved out of the data layer -----------------------
  // The property's tagline, description, fact labels and house rules were literals in src/lib/property.ts and rendered in English on /th and /zh, on the homepage and the property page both. The guest review quote stays English, because a guest's own words translated are no longer the guest's words; it is marked lang=en instead.
  // -- Cosmos House preview copy. Facts only from fields the property profile asserts.
  metaCosmosTitle: "Cosmos House, Chang Khlan, Chiang Mai",
  metaCosmosDesc: "Two bedrooms, two bathrooms and space for four guests in Chang Khlan, Chiang Mai. Booking by enquiry: send us your dates for availability and price.",
  cosmosTagline: "Two bedrooms and two bathrooms for up to four guests, in Chang Khlan, Chiang Mai",
  cosmosNotOpenTitle: "Booking by enquiry",
  cosmosNotOpenBody: "Send us your arrival and departure dates and the number of guests. We'll reply personally with availability and a price for your stay.",
  cosmosEnquire: "Enquire about availability",

  lotusTagline: "A three-storey townhouse with a rooftop terrace, within walking distance of the Night Bazaar.",
  lotusDesc1: "Lotus House is your base for adventure and local living in Chiang Mai. Tucked on a quiet street among friendly neighbours, this three-storey home blends comfort with character, offering spacious rooms and a rooftop terrace to relax after exploring the city's vibrant markets, temples, and nightlife.",
  lotusDesc2: "Lotus House features two king bedrooms, three dining spaces (indoor table, kitchen island, and rooftop terrace), a fully equipped kitchen, and a rooftop soaking tub. Fast Wi-Fi, smart TV, and a safety box are included. Gated parking for one car and motorbike rental are available, with a 7-Eleven a 4-minute walk away.",
  beds: "Beds",
  factKitchen: "Kitchen",
  factRooftop: "Rooftop",
  ruleNoPets: "Pets not allowed",
  ruleLimitedMobility: "Not suitable for individuals with limited mobility",
  ruleWheelchair: "Wheelchair inaccessible",

  // -- how it works: the six service cards ---------------------------------
  // S1 feasibility study, card body. CORE[0].body
  hwCore1Body: "One site visit, a written analysis and an hour on a call going through it with you. We model your property against real local comparables and give you a straight recommendation at the end. Worth taking when there is no occupancy record to read — an unlisted property, or one whose numbers are not telling you what you need to know.",
  hwCore1Get1: "Market and demand analysis — location, competition, achievable nightly rate, seasonality",
  hwCore1Get2: "Property assessment and positioning, including which feature to lead on",
  hwCore1Get3: "Operating cost modelling",
  hwCore1Get4: "Business case across up to three scenarios: rate, occupancy, revenue, NOI, breakeven, ROI",
  hwCore1Get5: "A direct comparison against simply renting it long-term",
  hwCore1Get6: "A written Go or No-Go recommendation",
  // CORE[0].limit, the Not included box
  hwCore1Limit: "A projection is not a promise. Occupancy moves with the season, the economy and the platforms, so we show you the conservative case and judge on that one.",
  // S2 vacation rental permission, card body. CORE[1].body
  hwCore2Body: "Short-stay letting in Thailand is governed by the Hotel Act and the non-hotel accommodation framework, and which rules apply depends on the property. We work out what yours is allowed to do, prepare the documents, and file under power of attorney so you do not have to deal with the office yourself.",
  hwCore2Get1: "Legal feasibility assessment against the Hotel Act framework",
  hwCore2Get2: "Building and safety equipment requirements review",
  hwCore2Get3: "Full document preparation",
  hwCore2Get4: "Submission and follow-up under power of attorney",
  hwCore2Limit: "Government fees, and any fire safety remediation the inspection turns up, are not included. And we handle the application — we cannot guarantee the government's decision.",
  // S3 management, card body. CORE[2].body
  hwCore3Body: "Listings, pricing, guests and compliance, run by the team here in Chiang Mai. It is the only service that runs continuously, and the one the others are built around.",
  hwCore3Get1: "Listing creation and management across the main OTA channels",
  hwCore3Get2: "A direct booking website, so not every night pays platform commission",
  hwCore3Get3: "Channel and rate management across all seven channels from one system",
  hwCore3Get4: "Guest communication across the whole stay",
  hwCore3Get5: "Review, Superhost and Guest Favourite management",
  hwCore3Get6: "Compliance upkeep, and TM30 guest reporting",
  hwCore3Limit: "Insurance is outside the fee. We will help you find a policy but we do not arrange or advise on one. Housekeeping, photography and interior work are separate services rather than exclusions — they are below.",
  // S4 housekeeping, card body. EXTRAS[0].body
  hwExtra4Body: "The turnover, the laundry, the restocking and the repairs, supplied by us for every stay, so you are not managing suppliers from another country. You deal only with us and receive one monthly invoice: each turnover at a fixed price set for your property, and each repair as a separate job. Leave it out and you keep your own cleaner, and pay them directly.",
  hwExtra4Get1: "Turnover cleaning to a written checklist, scheduled around arrivals",
  hwExtra4Get2: "Laundry on every turnover and mid-stay",
  hwExtra4Get3: "Consumables kept stocked",
  hwExtra4Get4: "Maintenance and repairs, supplied by us and invoiced per job",
  // S5 photography, card body. EXTRAS[1].body
  hwExtra5Body: "The photographs are the first thing a guest sees, and most owners' were taken to remember a room rather than to let it. We brief the shoot, direct it, and edit the set to the standard the channels expect.",
  hwExtra5Get1: "Interior and exterior shoot, styled and lit for short-stay listings",
  hwExtra5Get2: "Editing and colour work to a consistent house standard",
  hwExtra5Get3: "A set sized and cropped for every channel, plus the direct site",
  hwExtra5Get4: "Reshoots when the property changes",
  // S6 interior design, card body. EXTRAS[2].body
  hwExtra6Body: "What a property earns is decided partly by what it is like to stay in. Where the numbers are held back by the house rather than the listing, we work out what to change, what it would cost, and whether the return justifies it — with the costing done properly rather than guessed.",
  hwExtra6Get1: "Advice on look, feel and the details guests actually book for",
  hwExtra6Get2: "What to add, what to replace, and what to leave alone",
  hwExtra6Get3: "Investment cost estimates against real supplier pricing",
  hwExtra6Get4: "The return on the spend, modelled the same way the study models the property",

  // -- how it works: included / not included, and the FAQ ------------------
  // INCLUDED[0]. Items 3 and 5 reuse hwCore3Get3 and hwCore3Get5, which are the same sentences.
  hwInc1: "Listings across the main OTA channels, plus testing secondary ones",
  hwInc2: "A direct booking website",
  hwInc4: "Guest communication for the full stay, with automation behind it",
  hwInc8: "Compliance upkeep once the permission is granted",
  hwInc9: "TM30 foreign guest reporting to Immigration",
  // EXCLUDED[0..6], the We do not column
  hwExc1: "Cleaning, turnover, laundry and maintenance. That is housekeeping, a separate service: take it and we supply it on one invoice; leave it out and you pay your own suppliers directly",
  hwExc2: "Insurance. We will help you find a policy but we do not arrange or advise on one",
  hwExc3: "The building work itself. We advise on it and cost it; we do not carry it out",
  hwExc4: "Long-term tenancy, and property sale or valuation",
  hwExc5: "Legal representation — we coordinate with counsel rather than advising",
  hwExc6: "Your tax filing",
  hwExc7: "Your own personal-use admin and your own guests",
  // FAQ[0..7]. The same array feeds faqSchema(), so these keys also fix the FAQPage structured data, which was English on all three locales.
  hwFaq1Q: "What do you charge?",
  hwFaq1A: "A percentage of room revenue for management, a little higher when you take housekeeping too, plus fixed fees for the one-off services you choose. Exact figures are quoted for your property rather than read off a rate card.",
  hwFaq2Q: "Do I have to take the study first?",
  hwFaq2A: "No. It is one service on the menu, not a gate. If your property is already listed and earning, your own numbers tell us more than a model would, and we will start from those instead. Where we think the study genuinely would change your decision, we will say so.",
  hwFaq3Q: "What if I do not have a licence, and do not want to apply for one?",
  hwFaq3A: "That is your choice, and there is still a lawful way to earn from your home. Under the published rules, stays of 30 nights or more need no hotel registration, so we can run your home for monthly guests only. If you later want shorter stays, a house or villa can be registered as non-hotel accommodation with the district office, and we handle that for you. A condo cannot use that route, so for a condo, monthly stays are the option. Rules change, so we confirm what applies to your property before you sign.",
  hwFaq4Q: "Am I locked into a contract?",
  hwFaq4A: "No minimum term on management. Either side can end it with 60 days written notice. Bookings already confirmed are honoured, and you choose whether we run them to the end or hand them to you. We hand the listings, calendars and channel accounts back to you, so everything the property has built stays yours.",
  hwFaq5Q: "What happens if a guest damages something?",
  hwFaq5A: "We inspect after every checkout and document anything found. On a channel booking we claim through that platform's own host cover, which is a guarantee programme with exclusions rather than insurance. A direct booking carries no such cover, which is why we recommend you hold your own policy, and why the feasibility study asks what it covers.",
  hwFaq6Q: "Can I still use the property myself?",
  hwFaq6A: "Yes, up to 60 nights a year at no charge, in any season, with 60 days notice so the nights are not already sold. Frequent owner use lowers projected revenue, and the feasibility report will show you by how much.",
  hwFaq7Q: "Do you handle tax?",
  hwFaq7A: "We provide the revenue reporting your accountant needs. We are not tax advisers and will not file on your behalf.",
  hwFaq8Q: "My condo says short lets are not allowed. Is that final?",
  hwFaq8A: "If your building has refused short stays, we won't list your condo for short stays. We need written approval from the building before we can proceed.",

  // -- how it works: inline page copy and the qualifier --------------------
  // Under the menu h2
  hwMenuIntro: "Six services, taken in whatever combination your property needs. Nobody takes all six.",
  // Under the Alongside the management h3
  hwExtrasIntro: "Housekeeping is taken with management. Photography and interior design can be taken with it or on their own. Each is quoted for your property.",
  // Under gatesTitle, ends on a colon leading into the two gate cards
  hwGatesBody: "Otherwise it is a sales document with a fee attached. Two things have to be true before we will manage a property, and they are different questions. A property that is already earning well answers both of them without a study:",
  hwGate1Label: "Gate one · your side",
  hwGate1Title: "At cautious occupancy, short-let has to beat renting it long-term.",
  hwGate1Body: "Not at the optimistic case — at the conservative one. We pull a real local long-term comparable at the time of the study rather than assuming one, because that number is what decides the verdict.",
  hwGate2Label: "Gate two · our side",
  hwGate2Title: "The property has to be worth managing properly.",
  hwGate2Body: "Our fee is a share of what the property earns, so below a certain level of revenue it does not fund the attention the property needs — and doing it badly helps nobody. A property with a real booking record answers this on its own numbers. This gate applies to management only.",
  hwGatesFoot: "If your case works but we are not the right size of co-host for it, we will say that too, and point you somewhere better.",
  hwQualifyIntro: "Four questions. This is the same shape as our intake, so you get the honest answer now rather than after a site visit.",
  hwMgmtIntro: "Management runs the listings, the pricing, the guests and the compliance. The physical work on the house is housekeeping, which you can add or leave out. With it, we supply the work and you receive one invoice from us. Without it, we arrange your own suppliers and you pay them directly. That is a different product from fully hands-off, and it is better that you know which one you are buying now.",
  hwTm30Eyebrow: "Included in management",
  hwTm30Title: "TM30 reporting is included.",
  hwTm30Body: "Every foreign guest has to be reported to Immigration. It is a legal obligation on the property, and it is tedious, so we do it as part of management rather than hand it back to you. Keeping the permission compliant once it is granted is part of the same job.",
  // Body of the closing CTA panel, under startNumbers
  hwClosingBody: "One site visit, a written analysis, an hour on a call walking you through it, and a straight Go or No-Go at the end. No management contract attached.",
  // qualifier.tsx, the four fieldset legends. The numbering is part of the label.
  hwQ1Legend: "1 · What kind of property",
  hwQ2Legend: "2 · Bedrooms",
  hwQ3Legend: "3 · Where in Chiang Mai",
  hwQ4Legend: "Does it have a private pool?",
  // Verdict shown before property type and bedrooms are both answered
  hwVEmptyKicker: "Answer the questions",
  hwVEmptyTitle: "We will give you a straight read.",
  hwVEmptyBody: "Property type and bedroom count move the answer more than anything else, so start there.",
  // Condo verdict. Conditional, not a no: the building decides.
  hwVCondoKicker: "It depends on your building",
  hwVCondoTitle: "A condo works when the building permits it in writing.",
  hwVCondoBody: "Condos take a different legal route. The non-hotel exemption that covers houses and townhouses is not available to them, so what matters instead is your building: the juristic person has to permit short stays in writing, and we need that on file before anything is signed. Most Chiang Mai buildings do prohibit stays under 30 days, so this often ends in a no — but it is the building's answer, not ours, and it is worth checking rather than assuming.",
  hwVCondoCta: "Ask us to check your building",
  // One-bedroom verdict. A real no stays a real no.
  hwV1Kicker: "Probably a no",
  hwV1Title: "A one-bedroom rarely beats a tenant.",
  hwV1Body: "On the conservative case, a one-bed usually earns you less than a long-term let would, and it competes head-on against cheap condo rentals we cannot beat on cost. If yours is unusual — a design-led place, or an exceptional location — tell us and we will look properly.",
  hwV1Cta: "Tell us why yours is different",
  // Two-bedroom verdict, the core fit. CTA reuses bookStudy.
  hwV2Kicker: "This is the core fit",
  hwV2Title: "A two-bed landed property is exactly what we look for.",
  hwV2Body: "Two-bedroom stock is the clearest gap between what Chiang Mai lists and what guests actually book, and it serves both the long-stay remote worker and the cultural tourist — so the forecast does not rest on one kind of guest.",
  // Appended to hwV2Body when the area is in the outer ring. Carries its own leading separator, so Chinese does not gain a stray space.
  hwV2Outer: " Out in the ring you will want off-street parking to make it work.",
  // Three-bed with a pool in the outer ring. CTA reuses bookStudy.
  hwV3PoolKicker: "Good fit, with a caveat",
  hwV3PoolTitle: "A three-bed with a pool in the outer ring works.",
  hwV3PoolBody: "It clears the conservative case with a modest margin. Bookings are lumpier than in town, so the seasonality assumptions matter more here than anywhere — which is the part the study is for.",
  // Three-bed without a pool
  hwV3NoPoolKicker: "Likely a no",
  hwV3NoPoolTitle: "A three-bed without a pool tends not to clear its own alternative.",
  hwV3NoPoolBody: "The nightly rate does not climb enough to cover the drop in occupancy, and the long-term let for a three-bed house is strong.",
  // Inserted for areas with thin comparable data. Carries its own leading separator.
  hwV3ThinData: " Wat Ket also has thin comparable data, which widens the error bars considerably.",
  // Closes hwV3NoPoolBody, after the thin-data clause when there is one. Carries its own leading separator.
  hwV3NoPoolTail: " We would need to see a real reason the rate would run high.",
  hwV3NoPoolCta: "Ask us to look anyway",
  // Three-bed, pool question not yet answered
  hwV3AskPoolKicker: "Depends on the pool",
  hwV3AskPoolTitle: "For a three-bed, the pool is the deciding factor.",
  hwV3AskPoolBody: "With one, in the outer ring, it works. Without one it usually does not, because the rate does not rise enough to offset lower occupancy. Answer the pool question above.",
  // Four bedrooms and up
  hwV4Kicker: "Conditional",
  hwV4Title: "Four bedrooms and up is the highest-variance case we see.",
  hwV4Body: "It has the strongest long-term rental alternative to beat, and thinner occupancy. It works when the property is genuinely design-led and can hold a premium rate — not when it is simply a large house. We will only quote it against real comparables.",
  hwV4Cta: "Send us the details",
  // Footnote at the bottom of the verdict panel
  hwQualifierFoot: "Indicative only. The study prices your property against real local comparables rather than a rule of thumb.",

  // -- how it works: the sample report, and the team roles -----------------
  // sample-report.tsx masthead, under the AgentSiam wordmark. The city name is not translated here because it comes from the same phrase on the real report's cover.
  hwSrKicker: "Feasibility & ROI study · Chiang Mai",
  // Says on the artefact itself that it is a sample. Never move this into a caption.
  hwSrSampleLabel: "Sample — not a client report",
  hwSrSampleBody: "The structure and format of the report a client receives. Figures are illustrative, not a forecast for any property.",
  // The report's cover question, set on two lines. Part A and part B are separated by a <br /> in the markup, so each language decides its own break point.
  hwSrTitleA: "Is short-let worth it",
  hwSrTitleB: "for this property?",
  // The four cover facts. Neighbourhood and Chang Khlan reuse neighbourhood and areaChangKhlan.
  hwSrFactProperty: "Property",
  hwSrFactPropertyValue: "2-bed townhouse",
  hwSrFactVisit: "Site visit",
  hwSrFactVisitValue: "Completed",
  hwSrFactVerdict: "Verdict",
  hwSrFactVerdictValue: "Section 6",
  hwSrContentsTitle: "What is in this report",
  // Page reference in the contents list. {n} is the page number.
  hwSrPage: "p. {n}",
  hwSrSec1: "1. Market and demand analysis",
  hwSrSec2: "2. Property assessment and positioning",
  hwSrSec3: "3. Operating cost model",
  hwSrSec4: "4. Business case, three scenarios",
  hwSrSec5: "5. Against a long-term tenant",
  hwSrSec6: "6. Recommendation: Go or No-Go",
  hwSrCaseTitle: "4 · Business case",
  hwSrCaseIntro: "Three scenarios. The verdict is judged on the conservative column, never the optimistic one.",
  hwSrColConservative: "Conservative",
  hwSrColBase: "Base",
  hwSrColOptimistic: "Optimistic",
  hwSrRowRate: "Average nightly rate",
  hwSrRowOccupancy: "Occupancy, annual",
  hwSrRowGross: "Gross revenue",
  hwSrRowOpex: "Operating cost",
  hwSrRowNoi: "Net operating income",
  hwSrRowBreakeven: "Breakeven occupancy",
  // aria-label on the grey bar standing in for a withheld baht figure. Renders six times.
  hwSrRedacted: "figure withheld in this sample",
  hwSrAltTitle: "5 · The alternative we test against",
  hwSrAlt1: "A real long-term rental comparable, pulled in this street at the time of the study",
  hwSrAlt2: "Net of the costs a tenant does not create: turnover, laundry, utilities, platform fees",
  hwSrAlt3: "Short-let has to beat it on the conservative column to pass",
  hwSrMoversTitle: "What moves the answer most",
  hwSrMover1: "Bedroom count, then off-street parking in the outer ring",
  hwSrMover2: "Seasonality: burning season is modelled, not averaged away",
  hwSrMover3: "Owner use — every blocked week is priced",
  hwSrRecTitle: "6 · Recommendation",
  hwSrRecVerdict: "Go — on the conservative case, with two conditions.",
  // Keeps the 52% figure, which is the occupancy of the conservative column in the table above it.
  hwSrRecBody: "Short-let clears the long-term comparable with margin at 52% occupancy. Conditional on the non-hotel exemption being filed before listing, and on the fire safety items in section 2 being remedied. A projection is not a promise: occupancy moves with the season, the economy and the platforms, which is why the conservative column is the one that decides.",
  hwSrFooterNote: "Sample document · illustrative figures",
  // The four team roles from src/lib/team.ts, which rendered in English on every locale.
  hwRoleFounder: "Co-founder",
  hwRoleAppraisal: "Appraisal & real estate",
  hwRoleDigital: "Digital & creative",
  hwRoleCoordination: "Project coordination",

  // -- homepage neighbourhood strip ----------------------------------------
  // The eight neighbourhood pages became substantial on 06/09/2026 and the homepage pointed at none of them: they were reachable from the nav and the footer only. This is the third route the spec names.
  homeAreasTitle: "Where in Chiang Mai",
  homeAreasSub: "The neighbourhood decides the holiday more than the house does. Here is each one, described as it actually is.",
  homeAreasLink: "All the neighbourhoods",

  // -- live chat, privacy policy sentence ----------------------------------
  // Rendered only when NEXT_PUBLIC_CRISP_WEBSITE_ID is set, so the policy cannot describe a chat provider the site is not running and cannot stay silent about one it is. Same shape as the payment-provider sentence above it, because it is the same legal argument: storage set because the visitor asked for something.
  privacyChatCookie: "Our chat provider sets its own cookie when you open the chat, so a reply reaches the conversation you started. It appears only once you open the chat, not while you are browsing, and it is not used for advertising.",

  // -- Google Analytics consent banner -------------------------------------
  // Shown only to visitors from the EEA, UK and Switzerland, and only when NEXT_PUBLIC_GA_MEASUREMENT_ID is set. See src/components/analytics-consent.tsx. consentLabel is the landmark name a screen reader announces, not visible text. The link after consentBody reuses `privacy`.
  consentLabel: "Analytics cookies",
  consentBody: "May we use Google Analytics to see how this site is used? It sets cookies only if you accept.",
  consentAccept: "Accept",
  consentDecline: "Decline",

  // -- cosmos house: description and house rules ---------------------------
  cosmosDesc1: "Cosmos House is a townhouse over three levels in Chang Khlan. The top level is a roof terrace with a freestanding bathtub, an outdoor shower and a table with chairs, and there is a small paved courtyard with a table as well.",
  cosmosDesc2: "Inside are two king bedrooms, two bathrooms, a full kitchen with a breakfast bar, a dining table, and a second lounge that opens onto a balcony. Two work desks, a smart TV, air conditioning, Wi-Fi, a washing machine and a safety box are included.",
  ruleNoSmokingIndoors: "No smoking indoors",
  ruleNoEvents: "No parties or events",

  // -- mae rim house: enquiry-only listing ---------------------------------
  metaMaeRimTitle: "Mae Rim House, Mae Rim, Chiang Mai",
  metaMaeRimDesc: "Two-bedroom detached house with a work room and garden in Mae Rim, Chiang Mai. Booking by enquiry: send us your dates for availability and price.",
  maeRimTagline: "Two bedrooms, a work room and a garden on 1,412 m² of land in Mae Rim, Chiang Mai",
  maeRimDesc1: "Mae Rim House is a detached house with 120 m² of living space, not counting the covered parking, on 1,412 m² of land in Mae Rim, north of Chiang Mai. Garden surrounds the house, and there is an outdoor seating area.",
  maeRimDesc2: "Inside are two bedrooms and a living room, all air-conditioned; two bathrooms, both with water heaters; a work room; and a dining room with a kitchen area and range hood. A washing machine is included.",
  factWorkRoom: "Work room",
  factLivingArea: "Living area",
  factLand: "Land",
  factParking: "Parking",
  maeRimLandValue: "1,412 m²",
  maeRimParkingValue: "2–3 cars",
  maeRimEnquireTitle: "Booking by enquiry",
  maeRimEnquireBody: "Send us your arrival and departure dates and the number of guests. We'll reply personally with availability and a price for your stay.",
  maeRimEnquire: "Enquire about availability",
  nearRajabhatMaeRim: "Chiang Mai Rajabhat University, Mae Rim campus",
  nearTaweerotMarket: "Taweerot Market",
  nearPremSchool: "Prem Tinsulanonda International School",
  nearKadFarangMaeRim: "Kad Farang Mae Rim",
  maeRimGettingAroundBody: "Driving times from the house, measured on Google Maps.",
  kmShort: "{n} km",

  // -- how-it-works hero proof chips ---------------------------------------
  ownerHeroProof1: "Team based in Chiang Mai",
  ownerHeroProof2: "7 booking channels plus a direct site",
  ownerHeroProof3: "We handle the licensing work",
  ownerHeroProof4: "Housekeeping, supplied by us",
  ownerHeroProof5: "No lock-in period",

  // -- monthly house rental and licence pages ------------------------------
  // /house-for-rent-chiang-mai. Guest page: Thai takes คุณ.
  hfrMetaTitle: "Houses for rent in Chiang Mai, by the month",
  hfrMetaDesc: "Private houses for rent in Chiang Mai by the month, found for you from their owners, with the total price for your dates before you decide.",
  hfrCrumb: "House for rent, monthly",
  hfrEyebrow: "Monthly stays · Chiang Mai",
  hfrH1: "Houses for rent in Chiang Mai, by the month.",
  hfrIntro: "Tell us your dates, size, area, budget and must-haves. We find a privately owned home that fits, from owners and never from other agents, and send it to you with the total price.",
  hfrAns1Q: "Monthly rate",
  hfrAns1A: "Priced per home for your dates. We send the total for the whole stay before you decide.",
  hfrAns2Q: "What's included",
  hfrAns2A: "Stated for each home before you book: utilities, cleaning and internet. At the houses we run, stays of 28 nights or more include utilities on fair use and one clean a week.",
  hfrAns3Q: "Deposit and terms",
  hfrAns3A: "Any deposit is agreed per home and stated before you book.",
  hfrAns4Q: "Wi-Fi",
  hfrAns4A: "If you need fast Wi-Fi, tell us when you enquire. We'll check with the owner and can ask for a recent speed test before you decide.",
  hfrHowTitle: "How it works",
  hfrHow1: "You send the request below: dates, bedrooms, area, budget and what the home must have.",
  hfrHow2: "We look for privately owned homes that fit.",
  hfrHow3: "We ask each owner for the price for your dates, what is included and the deposit.",
  hfrHow4: "For each home, we'll show you the total price for your stay, what's included and the deposit amount. You pay AgentSiam. The owner looks after the home during your stay.",
  hfrHaveBody: "We run houses ourselves too, in Chang Khlan and Mae Rim, so a stay booked through us is handled by the same team on the ground.",
  hfrHaveLink: "See our houses",
  hfrFormTitle: "Tell us what you need",
  hfrFaqTitle: "Questions guests ask",
  hfrFaq1Q: "Do you have a private house free for a month in Chiang Mai?",
  hfrFaq1A: "Send your dates through the form on this page. We look for privately owned houses that are free for those dates and reply with the ones that fit, each with the total price.",
  hfrFaq2Q: "What does the monthly rate cover?",
  hfrFaq2A: "It depends on the home, and we state it for each one before you book: utilities, cleaning and internet. At the houses we run, stays of 28 nights or more include utilities on fair use and one clean a week on a fixed day and time. Extra cleans are charged.",
  hfrFaq3Q: "What is the deposit?",
  hfrFaq3A: "Any deposit is agreed per home and stated before you book, so you know it before you pay anything.",
  hfrFaq4Q: "Is the Wi-Fi fast enough for remote work?",
  hfrFaq4A: "It depends on the home. If you need fast Wi-Fi, tell us when you enquire. We'll check with the owner and can ask for a recent speed test before you decide.",
  hfrFaq5Q: "Can you find a house near Nimman, Santitham or the Old City?",
  hfrFaq5A: "Yes, ask. Choose the area in the form, or say anywhere in Chiang Mai, and we tell you plainly if we cannot find a match.",
  hfrFaq6Q: "Do you work with other agents?",
  hfrFaq6A: "No. We work directly with owners.",
  hfrFormName: "Your name",
  hfrFormEmail: "Email",
  hfrFormOptional: "optional",
  hfrFormArea: "Area",
  hfrFormAreaAny: "Anywhere in Chiang Mai",
  hfrFormCheckIn: "Arrive",
  hfrFormCheckOut: "Leave",
  hfrFormBudget: "Budget",
  hfrFormFoundVia: "How did you find us?",
  hfrFormFoundViaHint: "e.g. Google, ChatGPT, a friend, Facebook",
  hfrFormRequired: "required",
  hfrFormSend: "Send request",
  hfrFormSending: "Sending...",
  hfrFormSentTitle: "Request received.",
  hfrFormError: "Sending failed. Please email us at {email}.",
  hfrFormConsent: "We use what you send only to reply to this request. See our",
  hfrFormPrivacy: "privacy policy",
  // /short-term-rental-licence-chiang-mai. Owner page: Thai takes ท่าน. Every legal line traces to str-legal-overview.md in agentsiam-consulting.
  licMetaTitle: "Short-term rental licence in Chiang Mai",
  licMetaDesc: "Do you need a licence to let your condo or house short term in Chiang Mai? The 30-night rule, the non-hotel route, and why condos cannot use it.",
  licCrumb: "Short-term rental licence",
  licEyebrow: "For owners · Chiang Mai",
  licH1: "Do you need a licence to rent out short term in Chiang Mai?",
  licIntro: "For stays under 30 nights, in most cases yes. Here is what the rules say today, for condos and for houses. Confirm the position for your own property before you list it.",
  licAns1Q: "Stays of 30 nights or more",
  licAns1A: "Legal without hotel registration.",
  licAns2Q: "Stays under 30 nights",
  licAns2A: "Fall under hotel-type registration under Thai law.",
  licAns3Q: "Houses, townhouses and villas",
  licAns3A: "Can take the non-hotel route: notify the local Registrar and obtain a Certificate of Exemption, instead of a full hotel licence.",
  licAns4Q: "Condos",
  licAns4A: "Cannot use the Certificate of Exemption. It is available to landed property only.",
  licExTitle: "The Certificate of Exemption",
  licRow1K: "Who can apply",
  licRow1V: "Owners of landed property: houses, townhouses and villas. Not condominium units.",
  licRow2K: "Limit",
  licRow2V: "Up to 8 rooms and 30 guests. Raised in 2023 from 4 rooms and 20 guests, and the old figure is still widely repeated.",
  licRow3K: "Valid for",
  licRow3V: "5 years, renewable.",
  licRow4K: "Inspection",
  licRow4V: "A safety inspection is mandatory: fire extinguishers, emergency lighting and smoke detectors.",
  licRow5K: "Where",
  licRow5V: "The District Office or the Provincial Administration Office.",
  licCondoTitle: "If you own a condo",
  licCondoBody: "The Certificate of Exemption is not open to condominium units, so a condo has no exemption route for stays under 30 nights. Stays of 30 nights or more do not need hotel registration. Separately from national law, your building's own rules can restrict short-term letting, so check them with the building's juristic person.",
  licHelpTitle: "We can file it for you",
  licHelpBody: "We assess your property against these rules, prepare the documents and file the application under power of attorney, so you do not have to deal with the office yourself.",
  licHelpLink: "See how it works",
  licContactLink: "Ask about your property",
  licFaqTitle: "Questions owners ask",
  licFaq1Q: "Do I need a licence to rent out my condo short term in Chiang Mai?",
  licFaq1A: "For stays under 30 nights, the rules treat it as hotel-type accommodation, and the non-hotel Certificate of Exemption is not available to condominium units. Stays of 30 nights or more do not need hotel registration. Your building's own rules can restrict short-term letting as well. Confirm the position for your unit before you list it.",
  licFaq2Q: "Is Airbnb legal in a Chiang Mai condo?",
  licFaq2A: "For stays of 30 nights or more, it needs no hotel registration, subject to your building's rules. For shorter stays a condo unit has no exemption route, because the Certificate of Exemption covers landed property only.",
  licFaq3Q: "Do I need a short-term rental licence for a house in Chiang Mai?",
  licFaq3A: "For stays under 30 nights, yes. A house, townhouse or villa can take the non-hotel route instead of a full hotel licence: notify the District Office or the Provincial Administration Office and obtain a Certificate of Exemption, valid for 5 years and renewable.",
  licFaq4Q: "How many rooms and guests does the Certificate of Exemption allow?",
  licFaq4A: "Up to 8 rooms and 30 guests, raised in 2023 from 4 rooms and 20 guests. The published sources do not settle whether rooms means bedrooms only or every habitable room.",
  licFaq5Q: "What does the safety inspection check?",
  licFaq5A: "Fire extinguishers, emergency lighting and smoke detectors.",
  licFaq6Q: "Is the 30-night rule enforced in Chiang Mai?",
  licFaq6A: "Enforcement is expanding in tourist-heavy areas, and in Chiang Mai that means Nimman and the Old City.",
  licLimitsTitle: "What this page is",
  licLimitsBody: "A summary of what published sources say today. It is not legal advice: confirm the position for your own property before you list it.",
  licSourcesTitle: "Sources",

  // -- area FAQ and contact guest pointer ----------------------------------
  // Neighbourhood FAQ. Answers 1 to 3 reuse the page's own lines; {area} is the localised name.
  areaFaqTitle: "Questions guests ask about {area}",
  areaFaqWhatQ: "What is {area} like to stay in?",
  areaFaqDistQ: "How far is {area} from the Old City?",
  areaFaqDistA: "{n} km from the Old City.",
  areaFaqSuitsQ: "Who is {area} a good fit for?",
  areaFaqMonthQ: "Can I rent a house in {area} by the month?",
  areaFaqMonthA: "Yes, ask. Send your dates, size and budget through our monthly request form, and we look for privately owned homes in {area} that fit. If we cannot find one, we tell you plainly.",
  areaFaqMonthLink: "Ask for a monthly house",

  // -- homepage, renter hero choices ---------------------------------------
  // Hero choice one of three, by length of stay. Links to Lotus House.
  homeChoiceNightsTitle: "A few nights",
  homeChoiceNightsBody: "Book direct, at the rate without the platform markup.",
  homeChoiceNightsCta: "Check dates",
  // Hero choice two. Facts from hfrAns2A: 28 nights or more, utilities on fair use, one clean a week.
  homeChoiceMonthTitle: "A month or more",
  homeChoiceMonthBody: "Stay 28 nights or more, with utilities on fair use and a weekly clean included.",
  homeChoiceMonthCta: "See the houses",
  // Hero choice three. Links to the monthly request form on /house-for-rent-chiang-mai.
  homeChoiceFindTitle: "Find me a home",
  homeChoiceFindBody: "Want a house we do not run? Tell us your dates, area and budget. We find privately owned homes that fit and introduce you to the owner, with the price for your dates.",
  homeFindTitle: "Want somewhere else? We find the house.",
  homeFindSub: "For any length of stay, in areas or at budgets our own houses do not cover.",
  homeFind1Title: "Tell us what you need",
  homeFind1Body: "Your dates, the area and your budget, in one short form.",
  homeFind2Title: "We find homes that fit",
  homeFind2Body: "Privately owned whole houses, each with the price for your dates, and we introduce you to the owner.",
  homeFind3Title: "Choose your home",
  homeFind3Body: "For each home, we'll show you the total price for your stay, what's included and the deposit amount. You pay AgentSiam. The owner looks after the home during your stay.",
  homeFaqTitle: "Before you book",
  homeFaq1Q: "Is booking direct safe?",
  homeFaq2Q: "What if my plans change?",
  homeFaq3Q: "When do I get the address?",
  homeFaq4Q: "Can you find a house that is not one of yours?",
  homeFaq4A: "Yes, for any length of stay. Tell us your dates, area and budget, and we'll check which privately owned homes are available for your dates, each with the total price for your stay and the deposit. You pay AgentSiam, and the owner looks after the home during your stay.",

  // -- Home page: the long-stay block, for guests here a month or more -----
  // Heading of the long-stay block. Guest register: คุณ, never ท่าน.
  longStayTitle: "Here for a month or more",
  longStaySub: "Homes for people who live and work here for a month or longer.",
  homeMonthlyHouses: "See monthly houses",
  homeSmokeEyebrow: "February to April",
  homeSmokeTitle: "Ready for smoke season",
  homeSmokeBody: "From February to April, Chiang Mai's air can turn hazy from seasonal burning. If that matters to you, ask us which homes have air purifying or PM2.5 filtering, and we will tell you before you book.",
  longStay1Title: "Matched to how you live",
  longStay1Body: "Tell us your dates, budget, area and whether you need a desk. We point you to the houses that fit.",
  longStay2Title: "Internet and a desk, asked before you book",
  longStay2Body: "Tell us you work from the house, and we ask about the internet and a place to work for each home we suggest.",
  longStay3Title: "Close to the centre, or out in a garden",
  longStay3Body: "Some houses are a short ride from the Night Bazaar and the Ping River. Others are further out, with a garden and more room.",
  // Homepage proof band: what every home shares, counted from the property list.
  homeProofTitle: "Homes across Chiang Mai",
  homeProofLanguages: "Our team usually replies the same day. We answer in English, Thai and Chinese.",
  homeProofCount: "{n} homes listed across {m} neighbourhoods",
  homeProofBody: "Browse photos and compare neighbourhoods. Can't find a fit? Tell us your dates and budget. We can also check with private owners we work with.",
  homeProofCta: "Browse the homes",

  // -- how-it-works Concept 2 (review build, English only) -----------------
  c2HeroTitle: "Your Chiang Mai property, run properly.",
  c2HeroSub: "We run vacation rentals from start to finish: the listings, the pricing, every guest and the permission. The problem is rarely the price. It is that too few of the right people see a property, and too few of those book. Moving both is the work we do.",
  c2CtaManage: "Have us manage yours",
  c2CtaStart: "Where are you starting from?",
  c2Proof1: "7 channels, plus your own booking site",
  c2Proof2: "TM30 filed for every foreign guest",
  c2Proof3: "A guest guide for your property",
  c2Proof4: "A team that lives in Chiang Mai",
  c2ChannelsLabel: "Where we list your property",
  c2WhyTitle: "Two numbers decide what a property earns",
  c2WhyBody: "How many of the right people see it, and how many of those book. Management runs both, and the permission that keeps the property on the platforms.",
  c2Why1Title: "Who sees it",
  c2Why1Body: "Your property on Airbnb, Booking.com, Agoda, Expedia, Vrbo, Trip.com and Google Vacation Rentals, run from one calendar, plus a booking site of your own where a booking pays no platform commission.",
  c2Why2Title: "Who books",
  c2Why2Body: "What a guest finds becomes the review the next guest reads. We answer every message across the stay, write a guide for your property, and live in Chiang Mai, so when something breaks at 11pm someone local reads the message.",
  c2Why3Title: "What keeps it listed",
  c2Why3Body: "The permission. We assess the property against the Hotel Act and the non-hotel framework, prepare the documents and file for you, and keep it in order once it is granted. We cannot guarantee the government's decision.",
  c2RouteTitle: "Where are you starting from?",
  c2RouteBody: "Three kinds of owner come to us. Pick yours.",
  c2Route1When: "Not listed yet",
  c2Route1Take: "Is it worth doing, and is it allowed?",
  c2Route1Why: "We model what the property would earn here against real local occupancy, and tell you whether it beats renting it long term. If the numbers say no, we say no. Then we handle the permission application and get the listing live. Your first step: the feasibility study.",
  c2Route2When: "Running it yourself",
  c2Route2Take: "Is handing it over worth what it costs?",
  c2Route2Why: "We take the listings, the pricing, the guests and the paperwork off your hands, and open the channels the property is not on yet. Keep your own cleaner if you like. Your first step: send us your last year of bookings. We read them at no cost and tell you what we would change.",
  c2Route3When: "With a co-host now",
  c2Route3Take: "Will you actually do better, and is switching a headache?",
  c2Route3Why: "We read your current statements before we suggest anything, and show you what we would run differently. Then we agree a start date with you and take over the listings and the calendar from that day. Your first step: send us your last year of statements.",
  c2ScopeTitle: "What management runs",
  c2ScopeIntro: "Management is the core. Housekeeping sits on top if you want it. There is no minimum term, and either side can end it with 60 days notice.",
  c2IncTitle: "Management includes",
  c2Inc1: "Listings and marketing",
  c2Inc2: "Your own direct booking site",
  c2Inc3: "Rates and calendar",
  c2Inc4: "Guest messages for the whole stay",
  c2Inc5: "Reviews",
  c2Inc6: "The guest guide",
  c2Inc7: "TM30 reporting",
  c2Inc8: "Keeping your permission in order once it is granted",
  c2ExcTitle: "Management does not include",
  c2Exc1: "Cleaning and upkeep, unless you add housekeeping",
  c2Exc2: "Insurance",
  c2Exc3: "The building work itself. We advise on it and cost it, and your chosen contractor carries it out",
  c2Exc4: "Long-term tenants",
  c2Exc5: "Your own tax filing",
  c2HkTitle: "Housekeeping adds",
  c2Hk1: "Turnovers between guests",
  c2Hk2: "Hotel-quality linen and laundry",
  c2Hk3: "Consumables restocked",
  c2Hk4: "Maintenance and repairs, supplied by us and invoiced per job",
  c2SupplierLine: "Said plainly: with housekeeping, we supply the cleaning and the repairs and you get one invoice from us. Without it, you keep your own cleaner and pay them directly.",
  c2FitTitle: "A plan before a contract.",
  c2FitBody: "We work with houses, townhouses and small buildings across Chiang Mai, and with condos where the building allows short stays. Before anything is signed, we look at what your property can earn and walk you through the plan. If short stays are not its best use yet, we will tell you, along with what would change that.",
  c2NeedTitle: "When you need them",
  c2NeedBody: "Not every owner needs these. When you do, we do them too.",
  c2Need1Title: "Feasibility study",
  c2Need1Body: "What the property would earn, before you commit.",
  c2Need2Title: "Vacation rental permission",
  c2Need2Body: "What your building and title allow, and the filing done for you.",
  c2Need3Title: "Interior photography",
  c2Need3Body: "Photos that meet the platforms' standards.",
  c2Need4Title: "Interior design and upgrades",
  c2Need4Body: "Where the property could earn more than it does.",
  c2FaqChargeQ: "What do you charge?",
  c2FaqChargeA: "A percentage of room revenue for management, a little higher when you take housekeeping too, plus fixed fees for the one-off services you choose. Exact figures are quoted for your property rather than read off a rate card.",
  c2FaqCleanQ: "Do I have to use your cleaning?",
  c2FaqCleanA: "No. Housekeeping is an add-on, not a condition. Keep your own cleaner if you prefer. If you add it, we supply the cleaning and the repairs and invoice you monthly.",
  c2FaqSwitchQ: "I am with another co-host. How does switching work?",
  c2FaqSwitchA: "Send us your last year of statements. We read them before we suggest anything. If you decide to switch, we agree a start date with you and take over the listings and the calendar from that day.",
  c2FaqNotListedQ: "I have not listed yet. Where do I start?",
  c2FaqNotListedA: "With the numbers. The feasibility study models what the property would earn and whether it beats a long-term let. If it does not, we tell you so.",
  c2CloseTitle: "Tell us where you are starting from.",
  c2CloseBody: "A few details about the property, and we come back to you with what we would do. It costs nothing to ask.",

  // -- owner form as ICP filter (review build, English only) ---------------
  c2FormLinkLabel: "Link to the listing",
  c2FormBedrooms: "Bedrooms",
  c2AreaElsewhere: "Elsewhere",
  c2FormPhoneLabel: "Phone or LINE",
  c2FormReachHint: "Email, or phone/LINE. At least one, so we can reply.",
  c2FormSub: "A few things to start. Everything else we can cover on a call.",
  c2FormNeedContact: "Please give an email, or a phone number or LINE ID, so we can reply.",

  // -- owner form required choices -----------------------------------------
  c2FormNeedDetails: "Please choose where you are starting from, the property type, where it is and the number of bedrooms.",

  // -- owner form: Wat Ket -------------------------------------------------

  // -- Concept 2 exclusions, full list -------------------------------------
  c2Exc6: "Property sale or valuation",
  c2Exc7: "Legal representation. We coordinate with your lawyer, who gives you the legal advice",
  c2Exc8: "Your own personal-use admin and your own guests",

  // -- Guide start point, 08/11/2026 ---------------------------------------
  // Paul, 08/11/2026: no public route or time is measured from the house.
  guideStartNote: "Every route and time starts at the {place} a few minutes' walk from the house. Your booking confirmation has the exact address and how to find the door.",
  guideStartHere: "Directions start here",
  guideStartPin: "Start: {place}",

  // -- Editorial outlets ---------------------------------------------------
  // Shown on the two editorial sections, which are published in English only. Rendered by TranslationNote, which prints nothing on the English locale.
  editorialEnglishNote: "You are reading this in English. It has not been published in your language.",
  // Footer label for the guest outlet. Carries its language in the Thai and Chinese labels so a reader is not sent to an English page unwarned.
  footJournal: "Journal of Chiang Mai",
  // Footer label for the owner outlet, in the Owners column.
  footHostNews: "Host Newsletter",

  // -- Editorial chrome, rendered around an article in the reader's own language ----
  // The two editorial outlets. Chrome is localised even where a piece is not, because the frame around a page is navigation and navigation is always translated.
  articleFaqTitle: "Questions people ask",
  articleReadNext: "Read next",
  articleSourcesTitle: "Sources",
  articleOutletEyebrow: "Published by AgentSiam, Chiang Mai",
  // Shown on the guest journal, pointing an owner at the owner outlet. Owner register: ท่าน.
  articleOtherHost: "Own a property in Chiang Mai rather than visiting?",
  articleOtherJournal: "Planning a stay in Chiang Mai rather than letting one?",
  // Carries {outlet}, the masthead name in the reader's own language.
  articleReadOutlet: "Read {outlet}",

  // -- K. Mike's pool villas: areas, features and per-villa copy -----------
  // Chang Khian is not Chang Khlan. Different neighbourhood, one letter apart, and Lotus House and Cosmos House are in the other one.
  vibeChangKhian: "quiet lanes at the foot of Doi Suthep, a short drive from Nimman",
  vibeChangPhueak: "north of the old city, markets and the university quarter",
  vibePaDaet: "south of the centre, near Central Airport and the ring road",
  vibeCharoenMueang: "east of the Ping river, around Charoen Mueang Road and the railway station",
  // Television, not smart TV. The owner's post says only that there is one.
  feature_tv: "Television",
  feature_bbq: "Barbecue",
  feature_garden: "Private garden",
  factPool: "Private pool",
  // One set of three keys for all the villas, rather than three keys each. The words do not differ by house.
  villaEnquireTitle: "Booking by enquiry",
  villaEnquireBody: "Send us your arrival and departure dates and the number of guests. We'll reply personally with availability and a price for your stay.",
  villaEnquire: "Enquire about availability",
  courtyardTagline: "Three bedrooms and a private pool in Chang Khian, Chiang Mai",
  courtyardDesc1: "Courtyard Villa is a three-bedroom pool villa in Chang Khian, at the foot of Doi Suthep. Every bedroom opens onto a garden courtyard of its own, and the pool sits at the centre of the house.",
  courtyardDesc2: "It is one of three villas in the same Chang Khian development, with Jasmine Villa and Silver Oak Villa, and each has a pool of its own. The kitchen has a barbecue, and Wi-Fi, a television, towels, soap and shampoo are included.",
  metaCourtyardTitle: "Courtyard Villa, Chang Khian, Chiang Mai",
  metaCourtyardDesc: "A three-bedroom private pool villa in Chang Khian, Chiang Mai, with a garden courtyard off every bedroom. Enquire for dates and a price.",
  jasmineTagline: "Three bedrooms, a large pool and a poolside terrace in Chang Khian, Chiang Mai",
  jasmineDesc1: "Jasmine Villa is a three-bedroom pool villa in Chang Khian, at the foot of Doi Suthep. It has a large private pool with a terrace running beside it.",
  jasmineDesc2: "It is one of three villas in the same Chang Khian development, with Courtyard Villa and Silver Oak Villa, and each has a pool of its own. The kitchen has a barbecue, and Wi-Fi, a television, towels, soap and shampoo are included.",
  metaJasmineTitle: "Jasmine Villa, Chang Khian, Chiang Mai",
  metaJasmineDesc: "A three-bedroom private pool villa in Chang Khian, Chiang Mai, with a large pool and a terrace beside it. Enquire for dates and a price.",
  silverOakTagline: "Three bedrooms, a very large pool and a sunken lounge in Chang Khian, Chiang Mai",
  silverOakDesc1: "Silver Oak Villa is a three-bedroom pool villa in Chang Khian, at the foot of Doi Suthep. It has a very large private pool, a silver oak garden, and a sunken lounge beside the water for coffee or a barbecue.",
  silverOakDesc2: "It is one of three villas in the same Chang Khian development, with Courtyard Villa and Jasmine Villa, and each has a pool of its own. The kitchen has a barbecue, and Wi-Fi, a television, towels, soap and shampoo are included.",
  metaSilverOakTitle: "Silver Oak Villa, Chang Khian, Chiang Mai",
  metaSilverOakDesc: "A three-bedroom private pool villa in Chang Khian, Chiang Mai, with a very large pool and a sunken lounge beside it. Enquire for dates and a price.",
  midCenturyTagline: "Three bedrooms and a large private pool in Chang Phueak, Chiang Mai",
  midCenturyDesc1: "Mid-Century Villa is a three-bedroom pool villa in Chang Phueak, north of the old city. It is built in a modern mid-century style, with open living space and a large private pool.",
  midCenturyDesc2: "The kitchen has a barbecue, and Wi-Fi, a television, towels, soap and shampoo are included.",
  metaMidCenturyTitle: "Mid-Century Villa, Chang Phueak, Chiang Mai",
  metaMidCenturyDesc: "A three-bedroom private pool villa in Chang Phueak, Chiang Mai, in a modern mid-century style. Enquire for dates and a price.",
  atriumTagline: "Four bedrooms, a double-height living room and a private pool in Pa Daet, Chiang Mai",
  atriumDesc1: "Atrium Villa is a four-bedroom pool villa in Pa Daet, south of the centre. The living room is double height and opens onto the private garden and the pool.",
  atriumDesc2: "The kitchen has a barbecue, and Wi-Fi, a television, towels, soap and shampoo are included.",
  metaAtriumTitle: "Atrium Villa, Pa Daet, Chiang Mai",
  metaAtriumDesc: "A four-bedroom private pool villa in Pa Daet, Chiang Mai, with a double-height living room opening to the garden and pool. Enquire for dates and a price.",

  // -- Pool villas: landmarks, getting around and the pool disclosure ------
  // Landmark labels for the villas' nearby lists. The minutes beside them are measured map routes from a public point, recorded in each unit's property profile with the date.
  nearNimmanhaemin: "Nimmanhaemin",
  nearMaya: "Maya Lifestyle Shopping Center",
  nearThaPhaeGate: "Tha Phae Gate and the Old City",
  nearCnxAirport: "Chiang Mai International Airport",
  nearCentralAirport: "Central Chiangmai Airport",
  nearCentralAirportPlaza: "Central Airport Plaza",
  // Says where the times are measured from, which is the same source-in-the-same-unit rule the Lotus House line follows. Never the house: a time measured from the door can be worked back to the door.
  villaGettingAroundBody: "Travel times from a public point a few minutes from the house, measured on a map route rather than looked up.",
  // The one safety disclosure every villa carries, from the private-pool-supervision entry in each unit's property profile. It claims nothing about fencing, because no source states whether there is any. Reword it the day the owner answers.
  villaPoolSupervision: "The villa has its own pool. Children need an adult with them around it, and it is not overlooked from every room.",

  // -- Pool villas: bed configuration and the Before you book answers ------
  // Bed configurations for the villas. Estimates, recorded as ESTIMATE in each unit's property profile: the photographs show king beds and the count follows the bedrooms. villaFaqExactA is what tells a reader which numbers on the page are of that kind.
  // Parking is an estimate off the flyer's gated frontage, so the answer says the number is confirmed rather than stating it flat.
  villaFaqParkingA: "Gated parking on the property. The number of spaces differs by villa, and we confirm it for yours when you enquire.",
  // Deliberately not guessed. A pet rule is the owner's policy rather than a fact about the building, and inventing one is a claim about what somebody else permits.
  villaFaqPetsA: "The owner has not set a pet policy for this villa yet. Tell us if you are travelling with one and we will confirm before anything is agreed.",
  villaFaqExactQ: "How exact are the numbers on this page?",
  // The honest compensation for having estimated. It names which figures are checked and which are read off the owner's material, and gives the route to a confirmed answer, in the same breath rather than a paragraph later.
  villaFaqExactA: "Guests, bedrooms, beds and bathrooms are the owner's own published figures for this villa. The driving times we measured ourselves, on a route rather than looked up. We confirm everything in writing when you enquire, before anything is agreed.",

  // -- Pool villas: bed configurations as the owner's own listings state them ----
  // Casa Sol H1 and Casa Jasmine H2 both state three 6-foot double beds. Not a guess: their Airbnb listings say it.
  // Horizon J1's listing gives a bed count and no configuration, so the strip gives the count and no configuration either.
  // The Most M2 and Hillmont M1 state king or queen without saying which room is which.

  // -- Garden Villa --------------------------------------------------------
  gardenTagline: "Four bedrooms, a private garden and a large pool in Pa Daet, Chiang Mai",
  // Every fact here is a field in the property profile, which took them from the owner's own Airbnb listing: two storeys, the pool's dimensions, the bedroom and bathroom counts.
  gardenDesc1: "Garden Villa is a four-bedroom pool villa in Pa Daet, south of the centre. It stands over two storeys around a nine by four metre saltwater pool, with the living space opening onto its own garden.",
  gardenDesc2: "Five bathrooms and parking for three cars. The kitchen has a barbecue, and Wi-Fi, a television, towels, soap and shampoo are included.",
  metaGardenTitle: "Garden Villa, Pa Daet, Chiang Mai",
  metaGardenDesc: "A four-bedroom private pool villa in Pa Daet, Chiang Mai, over two storeys with its own garden. Enquire for dates and a price.",

  // -- neighbourhood names: the three added for K. Mike's villas -----------
  // Chang Khian is not Chang Khlan. The Thai spelling is the one in the property profile, Paul 11/11/2026. Chinese leaves these three in Latin, as the villa descriptions already do.
  areaChangKhian: "Chang Khian",
  areaChangPhueak: "Chang Phueak",
  areaPaDaet: "Pa Daet",
  areaCharoenMueang: "Charoen Mueang",
  // Labels a link to ONE house. viewProperty says 'See the houses' and belongs on a link to the collection; it was on both, so a footer link under 'All properties' promised a selection and opened a single townhouse.

  // -- the renter request form (sr), on the monthly-stay page and every enquiry-only property page ----
  srPhone: "Phone",
  srWhatsApp: "WhatsApp",
  srLine: "LINE ID",
  // A legend over the four channels. At least one is required and the server refuses a submission with none: email alone excluded Thai and Chinese renters who use LINE and nothing else.
  srContactTitle: "How should we answer you?",
  srReplyLanguage: "Answer me in",
  // The three languages as the renter picks one to be answered in, which is not the same question as the language switcher in the header: these are named in the language of the page, not in their own.
  srLangEn: "English",
  srLangTh: "Thai",
  srLangZh: "Chinese",
  // Asked because the lead file already carries "about 2026-12-21 (start flexible)" in a dates cell, which no filter can use.
  srFlexLabel: "How fixed are those dates?",
  srFlexExact: "Exact",
  srFlexFewDays: "A few days either way",
  srFlexMonth: "The month, dates not fixed yet",
  srAdults: "Adults",
  srChildren: "Children",
  srChildrenAges: "Ages",
  srChildrenAgesHint: "e.g. 4 and 7",
  srBedroomsMin: "Bedrooms, at least",
  srBudgetHint: "e.g. 30000",
  srBudgetUnit: "Per",
  srUnitNight: "Night",
  srUnitMonth: "Month",
  srUnitStay: "Whole stay",
  srBudgetCurrency: "Currency",
  // Eight fixed choices rather than the paragraph these same eight things arrive in today. The shape is what makes them matchable against the property pool.
  srMustHavesTitle: "Must-haves",
  srMustWifi: "Fast wifi",
  srMustDesk: "A desk to work at",
  srMustPool: "A pool",
  srMustParking: "Parking",
  srMustKitchen: "A kitchen",
  srMustAircon: "Air conditioning in every room",
  srMustWasher: "A washing machine",
  srMustWalkable: "Walking distance to shops",
  // The disclosure the minority-case questions sit behind: pets, children's ages, a vehicle. The majority is not asked to read them.
  srMoreTitle: "More about your stay",
  srMoreHint: "All optional, and the more we know the fewer questions we come back with.",
  srPartyLabel: "Who is coming?",
  srPartySolo: "Just me",
  srPartyCouple: "A couple",
  srPartyFamily: "A family",
  srPartyGroup: "A group of friends",
  srPartyRemote: "Working remotely from the house",
  srVehicle: "Will you have a car or motorbike?",
  srPetsLabel: "Pets",
  srPetsNone: "No pets",
  srPetsDog: "Dog",
  srPetsCat: "Cat",
  srPetsOther: "Another animal",
  srPetsCount: "How many",
  srPetsSpecies: "Which animal",
  srNotes: "Anything else we should know",
  srNotesHint: "A quiet street, close to a school, a bathtub, anything that matters to you.",
  // The consent record. The recipient is named in the words of the form, because nothing may be delivered to an owner without it, and the exact string shown is stored on the inquiry record in the language it was shown in. Unticked is a real answer and is recorded as one.
  srConsentOwner: "Yes, you may pass what I am looking for to a property owner or their co-host so they can answer it.",
  srConsentOwnerHint: "Your name and the way to reach you stay with us. They reach an owner only once that owner has accepted our introduction terms. Leave this unticked and we will only offer you homes we run ourselves.",
  srAboutProperty: "You are asking about {property}. Tell us your dates and we will come back with availability and a price.",
  srSentBody: "A person reads it and answers on the channel you gave us. If it is urgent, write to",

  // -- the renter request form: the unanswered option ----------------------
  // The first and default option on the three questions behind the disclosure: who is coming, a vehicle, pets. They are selected rather than typed, and most renters never open that block, so a default of "a couple" or "no pets" would write an answer nobody gave into the lead row. Blank is a real state in the CRM files and is stored as one.
  srNotSaid: "Not said",

  // -- the renter request form: no way to reach them -----------------------
  // The one required rule no HTML attribute can express: at least one of four fields, none of them individually required. Without its own message the renter saw "sending failed, email us instead", which is both wrong and a dead end.
  srContactMissing: "Please give us one way to reach you: email, phone, WhatsApp or LINE.",

  // -- the renter request form: the layout pass ----------------------------
  // The form is three sections with real headings rather than one column of thirty-two controls. A renter should be able to see where they are in it.
  srSectionYou: "You and your dates",
  srSectionLooking: "What you are looking for",
  // Replaces the hint under four empty boxes that read as four required fields. One channel is chosen from a list now, so the rule is in the shape of the thing rather than in a line of text contradicting it.
  srContactPick: "We answer on whichever you choose.",
  // Reads as a sentence with the language select inside it, rather than as a full-width labelled row shouting as loudly as the dates. Stands alone: it is never joined to the sentence before it, because word order differs in all three languages.
  srAnswerInline: "Answer me in",
  // The same treatment for the date flexibility, which sits under the two date fields it qualifies.
  srDatesInline: "These dates are",
  // One label over the adults and children counts, so the two counts stop shouting as two separate questions.
  srGuests: "Guests",

  // -- the renter request form: the handle examples, and the intro that promised email ----
  // The one field beside the channel chooser takes whatever that channel is addressed by, so it shows an example of that channel's own shape. The same example in all three languages: it is a format, not a sentence.
  srHandleEmail: "you@example.com",
  srHandlePhone: "+66 81 234 5678",
  srHandleWhatsApp: "+66 81 234 5678",
  srHandleLine: "@your-line-id",
  // Replaces a line that promised a reply by email, which sat directly above a form offering phone, WhatsApp and LINE and contradicted the field under it.
  srFormIntro: "A person reads every request and answers on the channel you choose.",

  // -- Results page chrome: the phone search pill and the full-screen map ----
  // Accessible name of the summary button that is the whole filter bar on a phone. The visible text is the search itself, which reads as a sentence rather than a label.
  psSearchEdit: "Change search",
  // Legend over the city, dates and guests inside the filter sheet. They live in the bar at 900px and up and only move into the sheet below it.
  psSearchGroup: "Search",
  // The dates half of the phone summary when no dates are set. An invitation rather than a state: it is the one field that changes what the property pages can then show.
  psAddDates: "Add dates",
  psAnyGuests: "Any guests",
  psDateRange: "{from} to {to}",
  // The floating button that takes the map full screen on a phone. One word: it sits over the results and is read at a glance.
  psMapOpen: "Map",
  psMapClose: "Close map",

  // -- editorial hubs and the email capture --------------------------------
  // Eyebrow on the lead card at the top of an outlet index.
  hubLatest: "Latest",
  hubReadFull: "Read in full",
  // There is no bylined author on either outlet, so the organisation is the byline, exactly as the Article markup says.
  hubByline: "AgentSiam, Chiang Mai",
  // Carries {n}, counted from the piece in the language it is read in. Words for English, characters for Thai and Chinese.
  hubMinRead: "{n} min read",
  // Masthead fact. Both outlets carry all three languages, so this is true on both.
  hubMetaLanguages: "Published in English, Thai and Chinese",
  // Masthead link down to the capture panel. No pronoun in Thai: the key is shared by the guest outlet and the owner outlet, whose registers differ.
  hubSubscribeJump: "Get new issues by email",
  // Heading over the lead piece's own answer questions, which stand in for a list of other pieces while there is only one.
  hubInsideTitle: "What this issue answers",
  hubArchiveTitle: "Everything published so far",
  // The rail of pages elsewhere on the site that belong in a reading hub.
  hubAlsoTitle: "Also worth reading",
  hubRailAreasLabel: "The neighbourhoods",
  hubRailAreasBody: "Chiang Mai area by area: Nimman, the Old City, Santitham, Chang Khlan, Wat Ket, Hang Dong, Mae Rim and Pa Daet, and what each is like.",
  hubRailHousesLabel: "Houses by the month",
  hubRailHousesBody: "Private houses in Chiang Mai for a month or longer, found for you from their owners, each with the total price for your dates.",
  hubRailLicenceLabel: "The licence question",
  hubRailLicenceBody: "Whether a licence is needed to let short term in Chiang Mai: the 30-night rule, the non-hotel route, and why condos cannot use it.",
  hubRailHowLabel: "How management works",
  hubRailHowBody: "Management as a Plus or Hands-off package, and four other services chosen to suit the property.",
  hubRailCitiesLabel: "Phuket and Bangkok",
  hubRailCitiesBody: "The same management service read for the two markets outside Chiang Mai, where the rules and the seasons are not the same.",
  subTitle: "New issues, by email",
  // Guest register in Thai: คุณ.
  subBodyJournal: "One email when we publish something new about visiting and staying in Chiang Mai. Nothing else.",
  // Owner register in Thai: ท่าน.
  subBodyHost: "One email when we publish something new for Chiang Mai property owners. Nothing else.",
  subEmailLabel: "Email address",
  subEmailPlaceholder: "you@example.com",
  subButton: "Subscribe",
  subSending: "Sending",
  // Carries {privacy}, which is rendered as a link using subConsentPrivacy as its text. No pronoun in Thai: this key is shared by both outlets.
  subConsent: "The address is used to send these issues and nothing else. Unsubscribe by replying to any of them. {privacy}",
  // The link text inside subConsent. Lower case on purpose: it sits mid-sentence in English.
  subConsentPrivacy: "Read the privacy policy",
  subSentTitle: "We have your email address",
  subSentBody: "We add it to our list by hand and use it only to send you new issues.",
  subErrorEmail: "Please enter an email address we can reach.",
  // Carries {email}, the contact mailbox, for a reader whose signup did not land.
  subErrorGeneric: "That did not send. Please email us at {email}.",
  subErrorNetwork: "No connection. Please try again, or email us at {email}.",

  // -- editorial hub closing call to action --------------------------------
  // The line over the guest outlet's own CTA pill, which carries the outlet's ctaLabel. Guest register in Thai: คุณ.
  hubCtaJournal: "Looking for somewhere to stay while you are here?",
  // The same line on the owner outlet. Owner register in Thai: ท่าน.
  hubCtaHost: "Ready to talk about your own property?",

  // -- LINE ----------------------------------------------------------------
  // Footer link to the LINE official account, beside the email address in the contact column.
  lineFooterLink: "Chat on LINE",
  // The add-us panel under a sent form. LINE is where a Thai enquiry actually continues, and a friend is a channel we can reach again.
  lineSentTitle: "Carry on in LINE",
  lineSentBody: "Add us as a friend and the enquiry carries on in LINE, which is where we reply fastest. Scan the code, or tap the button on a phone.",
  lineSentCta: "Add us on LINE",
  // The QR is not decoration: on a desktop browser the add-friend link shows a profile page rather than opening the app, so the code is the only thing that works from a laptop.
  lineQrAlt: "QR code that adds AgentSiam on LINE",

  // -- Incomplete email address, request and owner forms (21/11/2026, Thai and Chinese unreviewed) ----
  // Renter request form. Shown by the browser on the email field when the address has no dot after the @.
  srEmailIncomplete: "That email address looks incomplete. Check the part after the @, for example name@gmail.com.",
  // Owner form on /contact. Same case as srEmailIncomplete, kept apart so the owner register can differ.
  c2EmailIncomplete: "That email address looks incomplete. Check the part after the @, for example name@gmail.com.",

  // -- City names (21/11/2026, Thai and Chinese unreviewed) ----------------
  // City names, read through nameKey in src/lib/areas.ts and src/lib/management-cities.ts. The English value is also the record value.
  cityNameChiangMai: "Chiang Mai",
  cityNameBangkok: "Bangkok",
  cityNamePhuket: "Phuket",
  // -- Chang Khlan Pool Villa (26/11/2026) ------------------------------
  // Every fact is a field in pending_ChangKhlanPoolVilla's property profile, from the owner's own Airbnb listing and her messages. No distance is given: none is measured.
  ckpvTagline: "Five bedrooms and a private saltwater pool in Chang Khlan, Chiang Mai",
  ckpvDesc1: "Chang Khlan Pool Villa is a five-bedroom house in Chang Khlan, the neighbourhood of the Night Bazaar. It has two storeys, a private saltwater pool with a spa jet, and a rooftop garden and terrace.",
  ckpvDesc2: "Four bathrooms inside and a fifth by the pool, one with a freestanding bathtub. A pool table, a table tennis table, a record player and a smart TV share the living space, the kitchen is fully equipped, and there is parking for four cars or more.",
  metaCkpvTitle: "Chang Khlan Pool Villa, Chang Khlan, Chiang Mai",
  metaCkpvDesc: "A five-bedroom private pool villa in Chang Khlan, Chiang Mai, for up to 12 guests, with a rooftop garden. Enquire for dates and a price.",
  ckpvFaqParkingA: "Parking on the property for four cars or more, with space for motorbikes.",
  ckpvFaqPetsA: "Pets are not allowed in this house.",
  ckpvFaqMinStayA: "The owner sets the minimum for your dates. Send them with your enquiry and we'll confirm it along with the price.",
  ckpvFaqExactA: "Guests, bedrooms, beds and bathrooms are the owner's own published figures for this house. We confirm everything in writing when you enquire, before anything is agreed.",
  ckpvPoolNote: "The house has its own pool. Children need an adult with them around it.",

  // -- Photo viewer --------------------------------------------------------
  // Full-screen photo viewer controls. Button titles, read by screen readers.
  photoPrevious: "Previous photo",
  photoNext: "Next photo",
  photoZoom: "Zoom in or out",
  photoLoadError: "This photo could not be loaded.",

  // -- Photo viewer, grid toggle -------------------------------------------
  // The grid's button that reopens the full-screen viewer on the outlined photo. Read by screen readers and shown as a tooltip.
  photoSingle: "Show one photo",

  // -- Property page, rating line and area map -----------------------------
  // The rating line under the title. {r} as the platform prints it.
  ratingReviewsOn: "{r} · {n} reviews on {source}",
  ratingReviewsAria: "Rated {r} out of 5 from {n} reviews on {source}",
  areaMapLabel: "Map of the neighbourhood around {name}",
  areaMapNote: "The circle marks the neighbourhood, not the house.",

  // -- Guest reviews, our own form and their display -----------------------
  reviewMetaTitle: "Write a review",
  reviewTitle: "How was your stay at {name}?",
  reviewIntro: "Thank you for staying with us. Your review goes on our website under the name you give below. We publish every review, good or bad, unless it shares private details, is abusive or is not about the stay.",
  reviewRatingLabel: "Your overall rating",
  reviewStarAria: "{n} out of 5",
  reviewTextLabel: "Your review",
  reviewTextHint: "At least {min} characters.",
  reviewNameLabel: "Your name as it should appear",
  reviewNameHint: "A first name or initials is fine.",
  reviewCountryLabel: "Where you are from (optional)",
  reviewConsent: "I agree that AgentSiam may publish this review, with the name and country I have given, on agentsiam.com.",
  reviewSubmit: "Send review",
  reviewSending: "Sending…",
  reviewThanks: "Thank you. Your review has reached us and will appear on the page once we have checked it.",
  reviewErrorInvalid: "Please give a rating, a review of at least {min} characters and a name, and tick the agreement.",
  reviewErrorLink: "This review link is not valid. Write to us and we will send you a new one.",
  reviewErrorDecided: "A review for this stay has already been published, so it can no longer be changed. Write to us if you would like it withdrawn.",
  reviewErrorDeclined: "The review you sent for this stay has already been decided and is not shown on our website, so it can no longer be changed. Write to us if you have a question about it.",
  reviewErrorGeneric: "Something went wrong and the review was not saved. Please try again.",
  reviewBadLinkTitle: "This link does not work",
  reviewsDirectTitle: "From guests who booked with us",
  reviewsDirectSummary: "{r} out of 5 from {n} reviews",
  reviewsDirectSummaryOne: "{r} out of 5 from 1 review",
  reviewRequestMessage: "Thank you for staying at {name}. If you have two minutes, we would love to hear how it went: {link}\n\nYour review goes on our website, and we publish every review, good or bad, unless it shares private details, is abusive or is not about the stay.\n\nThank you,\nThe AgentSiam team",

  // -- Garden Pavilion and Thai Garden House, S7 enquiry pages. Thai and Chinese await Paul's review ----
  gpTagline: "One bedroom, a covered verandah and a shared pool in a private garden in Don Kaeo, Mae Rim",
  gpDesc1: "Garden Pavilion is a hand-built wooden house with one bedroom, in a private garden compound of about 1,600 m² in Don Kaeo, Mae Rim, north of Chiang Mai. It shares the compound and its pool with one other house, Thai Garden House.",
  gpDesc2: "The bedroom has a king bed and its own bathroom. A large kitchen and dining room has space to work or sit, and both rooms are air-conditioned. Outside are a covered verandah over the garden, an outdoor cooking station with a sink, and a tiled area for eating and sitting. A washing machine is included, the bed sheets are changed weekly, and electricity and water are included. Let by the month only.",
  metaGpTitle: "Garden Pavilion, Don Kaeo, Mae Rim, Chiang Mai",
  metaGpDesc: "A one-bedroom wooden house with a shared pool in a private garden in Don Kaeo, Mae Rim, Chiang Mai. Monthly lets only. Enquire for dates.",
  tghTagline: "A one-bedroom Thai-style house with a shared pool in a private garden in Don Kaeo, Mae Rim",
  tghDesc1: "Thai Garden House is a Thai-style house with one bedroom, in a private garden compound of about 1,600 m² in Don Kaeo, Mae Rim, north of Chiang Mai. It shares the compound and its pool with one other house, Garden Pavilion.",
  tghDesc2: "The bedroom has a queen bed, and there is also a sofa bed and a floor mattress. There is one bathroom, and electricity and water are included. Let by the month only.",
  metaTghTitle: "Thai Garden House, Don Kaeo, Mae Rim, Chiang Mai",
  metaTghDesc: "A one-bedroom Thai-style house with a shared pool in a private garden in Don Kaeo, Mae Rim, Chiang Mai. Monthly lets only. Enquire for dates and a price.",
  donKaeoFaqPetsA: "Tell us in your enquiry if a pet is coming with you, and we will ask the owner before anything is agreed.",
  donKaeoFaqMinStayA: "One month. This house is let by the month only.",
  donKaeoFaqGuestsA: "2, the owner's own figure for this house.",
  donKaeoFaqAddressA: "Once your stay is agreed. This page shows the area only.",
  donKaeoFaqExactA: "Bedrooms, beds, bathrooms and guests are the owner's own figures for this house, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, before anything is agreed.",
  donKaeoPoolNote: "The pool is shared with the one other house in the compound.",
  acmTagline: "A brand new one-bedroom condo in Charoen Mueang, Chiang Mai, with a saltwater pool, gym and sauna in the building",
  acmDesc1: "A brand new one-bedroom condo of 32 m² in Arise Charoen Mueang, fully furnished with new furniture and appliances. The kitchen has an island and a range hood, and there is a washer and dryer in the unit.",
  acmDesc2: "The building has a saltwater pool, a sauna, a steam room, a gym and a library, and runs a free shuttle to Central Chiangmai, Makro and Big C. Central Festival, Bangkok Hospital and international schools are nearby. Let by the month only.",
  acmPoolNote: "The pool is the building's, shared with other residents, and so are the sauna, steam room and gym.",
  acmFaqMinStayA: "One month. This condo is let by the month only, and a longer contract lowers the monthly rent.",
  acmFaqExactA: "The bedroom count and the size are the owner's own figures for this condo, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, before anything is agreed.",
  metaAcmTitle: "Arise Charoen Mueang 1-Bed, Charoen Mueang, Chiang Mai",
  metaAcmDesc: "A brand new one-bedroom condo in Charoen Mueang, Chiang Mai, with a saltwater pool, sauna and gym in the building. Let by the month only. Enquire for dates.",
  ckthTagline: "Three bedrooms for up to six in a village with 24-hour security in Chang Khlan, Chiang Mai, with a shared pool",
  ckthDesc1: "A whole townhouse in a village in Chang Khlan, south-east of the Old City moat, with security guards on duty around the clock. Downstairs are the living room, the dining area and an open kitchen with an electric stove and a microwave.",
  ckthDesc2: "The three bedrooms are upstairs: the master with a king bed, a sofa bed and a TV corner, and two rooms with queen beds. Two bathrooms, air conditioning, wifi, a washing machine and free parking; drinking water, tea and coffee are supplied, and on stays over seven days the house is cleaned and the linen changed once a week.",
  ckthFaqParkingA: "Free parking at the house.",
  ckthFaqExactA: "Guests, bedrooms, beds and bathrooms are the owner's own figures for this house, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, before anything is agreed.",
  ckthPoolNote: "The pool is the village's, shared with other residents rather than the house's own; children need an adult with them around it.",
  nearWuaLai: "Wua Lai Walking Street",
  nearNightBazaar: "Chiang Mai Night Bazaar",
  metaCkthTitle: "Chang Khlan Townhouse, 3 bedrooms, Chang Khlan, Chiang Mai",
  metaCkthDesc: "A three-bedroom townhouse for up to six in Chang Khlan, Chiang Mai, in a village with 24-hour security and a shared pool. Enquire for dates and price.",

  // -- Contact page phone line ---------------------------------------------
  // Label before CONTACT_TELEPHONE on the contact page. The footer shows the number unlabelled, like the email.
  contactPhoneLabel: "Phone and WhatsApp:",

  // -- Hang Dong Garden House (P-0023), enquiry only -----------------------
  hdghTagline: "A two-bedroom house with teak furniture in a tree garden of about 3,000 m², looking over rice fields in Hang Dong",
  hdghDesc1: "Hang Dong Garden House stands in a tree garden of about 3,000 m² in Hang Dong, south of Chiang Mai, with views over the rice fields. A gardener looks after the garden and the trees, and that is included in the rent.",
  hdghDesc2: "There are two bedrooms, one with a king bed and one with a single bed, for up to 3 guests, and two bathrooms with showers. The house is furnished in teak and has internet installed. Let by the month only.",
  metaHdghTitle: "Hang Dong Garden House, Hang Dong, Chiang Mai",
  metaHdghDesc: "A two-bedroom house in a tree garden of about 3,000 m² with rice field views in Hang Dong, Chiang Mai. Let by the month only. Enquire for dates.",
  hdghNoPool: "There is no pool; the space outside is the tree garden, looking over the rice fields.",
  hdghOffCentre: "The house is a little out of the centre, among rice fields and trees, so we recommend a car or scooter for getting around.",
  hdghPriceNote: "Electricity, water and internet are extra. The deposit is two months.",
  hdghFaqExactA: "Bedrooms, beds, bathrooms, guests and the garden size are the owner's own figures for this house, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, before anything is agreed.",

  // -- Footer contact icons ------------------------------------------------
  // Accessible names for the round contact icons in the footer. LINE reuses lineFooterLink.
  footFacebook: "AgentSiam on Facebook",
  footWhatsApp: "Chat on WhatsApp",
  footEmail: "Email us",
  // -- /properties, stay-length cards and why-book row ---------------------
  // {city} is styled as the accent word. Thai: no space before a continuing phrase, filled with fillCity().
  psStaysTitle: "Check dates for {city}.",
  psStaysSub: "Pick the stay closest to yours, and the dates go with you to every house you open.",
  psStayCta: "See these dates",
  psWhyTitle: "Why book with AgentSiam",
  psWhy1Title: "Two ways to stay",
  // The two guest offers, as homeChoiceFindBody and the house tiles state them.
  psWhy1Body: "Book the houses we run directly, or ask about a privately owned home and we introduce you to its owner.",
  psWhy2Title: "A person answers",
  // From askBody on the house pages.
  psWhy2Body: "Write to us about any house. A person answers, usually the same day.",
  psWhy3Title: "No platform in between",
  // From homeChoiceNightsBody and homeFind3Body.
  psWhy3Body: "Book our houses direct, or ask about a privately owned home and pay us the total price for your stay. Either way, no platform fee is added.",

  // -- /properties, the four guest segments from narrative-system.md section 4 ----
  // Short stay segment: couples, families and groups on holiday, and Thai weekenders.
  psSegShortTitle: "A holiday or a weekend away",
  psSegShortStay: "Two to seven nights",
  // Remote worker segment: remote workers and freelancers, on a DTV or a visa-free month.
  psSegRemoteTitle: "Working remotely",
  psSegRemoteStay: "A month to six months",
  // Winter stayer segment: older visitors escaping a northern winter.
  psSegWinterTitle: "Away for the winter",
  psSegWinterStay: "About two months, November to February",
  // Family segment: families relocating or trying the city, often with children in international school.
  psSegFamilyTitle: "Trying the city as a family",
  psSegFamilyStay: "Three to four months, or a school term",

  // -- Condo near Central Airport (P-0019), enquiry only --------------------
  cncaTagline: "A two-bedroom condo of 60 m² with a mountain view from the living room, near Central Airport Plaza",
  cncaDesc1: "A two-bedroom condo of 60 m² south of the Old City, about 18 minutes on foot from Central Airport Plaza. The living room opens onto a balcony, with a view over the city to the mountains.",
  cncaDesc2: "There are two bedrooms, each with a queen bed, for up to 4 guests, and two bathrooms. The kitchen has a sink, a microwave and an electric stove, and there is a dining table and a washing machine. Let by the month, one month minimum.",
  metaCncaTitle: "Condo near Central Airport, Chiang Mai",
  metaCncaDesc: "A two-bedroom, two-bathroom condo of 60 m² with a mountain view, near Central Airport Plaza in Chiang Mai. Let by the month. Enquire for dates.",
  cncaNoPool: "There is no pool or gym; the building has no shared facilities.",
  cncaPriceNote: "Electricity, water and wifi are paid by the tenant.",
  cncaFaqPetsA: "Pets are not allowed in this condo.",
  cncaFaqExactA: "Bedrooms, bathrooms and the size are the figures the owner's agent gave for this condo, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, before anything is agreed.",
  nearWatSriSuphan: "Wat Sri Suphan",
  cncaFaqGuestsA: "4, in two bedrooms with a queen bed each.",
  cncaFaqMinStayA: "One month. This condo is let by the month only.",

  // -- Saraphi Tiny House (P-0039), enquiry only --------------------------
  sthTagline: "A newly built 45 m² house in Saraphi with a double-height living room, a spare room and a fenced garden. Pets welcome",
  sthDesc1: "A newly built, fully furnished house of 45 m² in a quiet neighbourhood of Saraphi, south-east of Chiang Mai, next to a longan orchard. The living room has a double-height ceiling and plenty of natural light, and both floors are air-conditioned.",
  sthDesc2: "There is one bedroom with its own half-bathroom, a separate spare room for a home office or a reading room, and a main bathroom with a rain shower. The kitchen has an electric oven, a glass-top stove and a range hood, and there is a washing machine and unlimited high-speed internet. The plot is fenced, with private parking and a small garden. Dogs and cats are welcome. Let by the month.",
  metaSthTitle: "Saraphi Tiny House I, Saraphi, Chiang Mai",
  metaSthDesc: "A newly built one-bedroom house of 45 m² with a spare room and a fenced garden in Saraphi, Chiang Mai. Pets welcome. Let by the month only. Enquire for dates.",
  sthNoPool: "There is no pool.",
  sthNotTransport: "It is out of town and suits someone with their own transport: about 20 minutes' drive to Central Festival, and 25 to Nimman and the airport, by the owner's estimate.",
  sthFaqPetsA: "Yes. Dogs and cats are both welcome in this house. Tell us in your enquiry which animals are coming with you.",
  sthFaqParkingA: "Private parking on a concrete drive inside the fenced plot.",
  sthFaqMinStayA: "One month. This house is let by the month only, and a contract of six or twelve months lowers the monthly rent.",
  sthFaqExactA: "The room count, the size and the drive times are the owner's own figures for this house, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, before anything is agreed.",
  vibeSaraphi: "south-east of the city past the Superhighway, villages and longan orchards",
  areaSaraphi: "Saraphi",

  // -- Saraphi Tiny House II (P-0040), enquiry only -----------------------
  sth2Tagline: "A newly built house in Saraphi with a double-height living room, a home office room and a fenced yard. Pets welcome",
  sth2Desc1: "A newly built, fully furnished house in a quiet neighbourhood of Saraphi, south-east of Chiang Mai, beside a longan orchard and next door to Saraphi Tiny House I. The living room has a double-height ceiling and plenty of natural light.",
  sth2Desc2: "There is one bedroom, a separate home office room with a built-in desk, and one and a half bathrooms, with a rain shower and a water heater. The kitchen has a new glass-top stove, a range hood and a microwave. High-speed internet, a washing machine and two air-conditioning units are included. The yard is fully fenced, with private parking. Dogs and cats are welcome. Let by the month.",
  metaSth2Title: "Saraphi Tiny House II, Saraphi, Chiang Mai",
  metaSth2Desc: "A newly built one-bedroom house with a home office room and a fenced yard in Saraphi, Chiang Mai. Pets welcome. Let by the month only. Enquire for dates.",
  sth2NotTransport: "It is out of town and suits someone with their own car or scooter: about 20 minutes' drive to Central Festival, and 25 to Nimman or the airport, by the owner's estimate.",
  sth2FaqParkingA: "Private parking inside the fully fenced yard.",
  sth2FaqExactA: "The room count and the drive times are the owner's own figures for this house, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, before anything is agreed.",
  nearKadFarangVillage: "Kad Farang Village",
  btgeTagline: "Four villas around one garden in Ban Tawai, Hang Dong, let together, with seven bedrooms for up to 15 guests",
  btgeDesc1: "Ban Tawai Garden Estate is four detached villas in one private compound of about 4,800 m² in Ban Tawai, the woodcarving village in Hang Dong, south of Chiang Mai. The four are let together. Garden paths run between them, among palms and trees.",
  btgeDesc2: "There are seven bedrooms, for up to 15 guests. The main villa has two floors and two bedrooms, and two single-storey villas have two bedrooms each. The fourth villa is the shared one: a living room with a television, a dining area, a fully equipped Western kitchen and one more bedroom. Every villa has its own bathroom, and in the two single-storey villas each bedroom has one. There is a private pool, seating outside in the garden, and parking. Let by the month.",
  metaBtgeTitle: "Ban Tawai Garden Estate, Hang Dong, Chiang Mai",
  metaBtgeDesc: "Four villas around one garden in Ban Tawai, Hang Dong, Chiang Mai, let together: seven bedrooms for up to 15 guests, and a private pool. Let by the month. Enquire for dates.",
  btgeNotTransport: "It is a village south of Chiang Mai, not the city: a car or scooter is the practical way to get around.",
  btgePoolNote: "The compound has its own pool. Children need an adult with them around it.",
  btgeFaqParkingA: "There is parking on the property. Tell us how many cars you will bring and we will confirm the spaces when you enquire.",
  btgeFaqExactA: "The bedrooms, beds, bathrooms, number of guests and size of the compound come from the owner's own description, and nothing on this page has been checked on site yet. We confirm everything in writing when you enquire, including the beds and bathrooms, before anything is agreed.",
  // -- the multi-screen forms: stay request, owner enquiry, filter count ----
  // The stay request is three screens: the stay, the house, how we reach you. Contact comes last because it is the largest ask.
  srStepOf: "Step {n} of 3",
  srStepStay: "Your stay",
  srStepHouse: "The house",
  srStepReach: "How we reach you",
  // Shared by the stay request and the owner enquiry, so no pronoun in Thai.
  srContinue: "Continue",
  srBack: "Back",
  // Shown in place of the two date pickers when the renter says only the month is fixed.
  srMonthStart: "Starting in",
  srMonthLength: "For about",
  srMonthOne: "1 month",
  srMonthsN: "{n} months",
  srDatesMissing: "Please choose your dates.",
  // One age select per child, replacing the free-text ages box.
  srChildN: "Child {n}",
  srAgeUnderOne: "Under 1",
  // Under the working-remotely tick, which is no longer a kind of party.
  srRemoteHint: "We will look for fast wifi and a desk.",
  // How-did-you-find-us chips. Google and Facebook are not translated.
  srFoundAi: "ChatGPT or another AI",
  srFoundFriend: "A friend",
  srFoundOther: "Somewhere else",
  srFoundOtherHint: "Where did you hear about us?",
  srFoundMissing: "Please tell us how you found us.",
  // The owner enquiry is three screens: the property, how it runs today and what they want, then the owner's details.
  ctStepOf: "Step {n} of 3",
  ctStepProperty: "Your property",
  ctStepYou: "How we reach you",
  // Under each chip question left unanswered, where it is, rather than one sentence at the bottom.
  ctPickOne: "Please choose one.",
  // Appears when an owner picks Elsewhere. Short: the record's area cell is forty characters.
  ctWhereElse: "Where is it?",
  // The filter panel's Apply button, counting what the draft filters would show.
  psShowOne: "Show 1 home",
  psShowN: "Show {n} homes",
  psShowNone: "No homes match",

  // -- owner enquiry: what a first reply needs to pitch --------------------
  // Second screen of the owner form. Each question is there because the nurture playbook or the proposal builder needs it; see src/lib/owner-enquiry.ts. Owner register: Thai takes ท่าน.
  ctStepNow: "How it runs today",
  ctNotSure: "Not sure",
  ctPickAny: "Choose all that apply.",
  ctFurnishedQ: "Is it furnished?",
  ctFurnishedFull: "Fully furnished",
  ctFurnishedPart: "Partly",
  ctFurnishedNone: "Not furnished",
  ctUnitsQ: "How many units would you let?",
  ctUnits3: "3 or more",
  ctFeaturesQ: "What does it have?",
  ctFeatAircon: "Air conditioning in every bedroom",
  ctFeatFibre: "Fibre internet",
  ctFeatKitchen: "Full kitchen",
  ctFeatWasher: "Washing machine",
  ctFeatParking: "Off-street parking",
  ctFeatPool: "Private pool",
  ctFeatDesk: "A desk to work at",
  // Condo only. Without the juristic person's written permission no proposal is possible.
  ctCondoPermitQ: "Does the building allow short stays in writing?",
  ctCondoPermitYes: "Yes, in writing",
  ctCondoPermitNo: "No",
  // Listed properties only. The owner's own reading settles the ICP until the 60-night count is done.
  ctOccupancyQ: "How booked is it, roughly?",
  ctOccMost: "Most nights",
  ctOccHalf: "About half",
  ctOccLess: "Fewer than half",
  ctAgreementQ: "When does your current agreement end?",
  ctWithin3: "Within 3 months",
  ctAgreeLater: "Later than that",
  ctAgreeNone: "No fixed end",
  ctOpeningQ: "When would you like to open?",
  ctOpenAsap: "As soon as possible",
  ctOpenLater: "Later",
  ctLicenceQ: "Does it have a short-term rental licence?",
  ctLicenceYes: "Yes",
  ctLicenceNo: "No",
  // Written to the lead's entry_ask as S-codes, see src/lib/owner-enquiry.ts.
  ctHelpQ: "What would you like help with?",
  ctHelpManage: "Full management",
  ctHelpClean: "Cleaning and upkeep",
  ctHelpLicence: "Getting a licence",
  ctHelpStudy: "A study of whether it pays",
  ctHelpPhotos: "Photos",
  ctHelpUnsure: "Not sure yet",
  ctLivesQ: "Where do you live?",
  ctLivesCm: "In Chiang Mai",
  ctLivesTh: "Elsewhere in Thailand",
  ctLivesAbroad: "Outside Thailand",
  ctMessageHint: "Anything we have not asked: a view, a rooftop, a recent renovation",

  // -- review form: per-field prompts and the length countdown -------------
  // Under the review box while it is shorter than the minimum. Guest register: Thai takes คุณ where a pronoun is needed.
  reviewTextRemaining: "{n} more characters to go",
  reviewPickRating: "Please choose a rating.",
  reviewNeedName: "Please add a name. A first name is fine.",
  reviewNeedConsent: "Please tick this so we can publish your review.",

  // -- /contact, one question for both sides -------------------------------
  // Read by renters and owners alike, so the Thai uses neither pronoun.
  contactAsk: "What can we help you with?",
  contactAskSub: "Pick one and we will ask only what we need to answer you.",
  contactPickGuest: "I'm looking for a place to stay",
  contactPickGuestSub: "For a few nights, a month or longer.",
  contactPickOwner: "I own a property",
  contactPickOwnerSub: "Management, a licence, or a study of whether it pays.",
  contactBookingNote: "Already have a booking with us?",

  // -- Beds and size, worded from the CRM's own count ----------------------
  bedKing: "{n} king",
  bedQueen: "{n} queen",
  bedDouble: "{n} double",
  bedSingle: "{n} single",
  bedSofa: "{n} sofa bed",
  bedKingOrQueen: "{n} king or queen",
  bedAny: "{n} beds",
  bedsJoin: ", ",
  sizeValue: "{n} m²",

  // -- Landmarks measured for pool houses ----------------------------------
  // Used by src/lib/admin/landmark-places.ts, which measures pool houses against them.
  nearCentralFestival: "Central Festival Chiang Mai",
  nearMeechokPlaza: "Meechok Plaza",
  nearMetaMall: "Meta Mall",
  nearOasisSaraphi: "Oasis Saraphi by Lotus's",
  nearWarorotMarket: "Warorot Market",
  nearThaninMarket: "Thanin Market",
  nearTonPhayomMarket: "Ton Phayom Market",
  nearMaeHiaMarket: "Mae Hia Market",
  nearHangDongMarket: "Hang Dong Market",
  nearMaeJoMarket: "Mae Jo Market",
  nearWatChediLuang: "Wat Chedi Luang",
  nearWatPhraSingh: "Wat Phra Singh",
  nearWatKetKaram: "Wat Ket Karam",
  nearWatSuanDok: "Wat Suan Dok",
  nearWatUmong: "Wat Umong",
  nearDoiSuthep: "Wat Phra That Doi Suthep",
  nearDoiKham: "Wat Phra That Doi Kham",
  nearJingJaiMarket: "Jing Jai Market",
  nearChamchaMarket: "Chamcha Market",
  nearMaiiam: "MAIIAM Contemporary Art Museum",
  nearBoSang: "Bo Sang Umbrella Village",
  nearWiangKumKam: "Wiang Kum Kam",
  nearRoyalParkRajapruek: "Royal Park Rajapruek",
  nearNightSafari: "Chiang Mai Night Safari",
  nearGrandCanyon: "Grand Canyon Water Park",
  nearBanTawai: "Ban Tawai Village",
  nearHuayTuengThao: "Huay Tueng Thao Reservoir",
  nearMaeSaWaterfall: "Mae Sa Waterfall",
  nearBotanicGarden: "Queen Sirikit Botanic Garden",
  nearWatDoiSaket: "Wat Phra That Doi Saket",
} as const;

export type Dictionary = { [K in keyof typeof en]: string };
