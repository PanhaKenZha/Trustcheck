// Demo trust data for Cambodia. Every seller, person, review and report here is fictional.
// Phone numbers use a "000" block so they don't point at real subscribers.
// Dates are generated relative to today so the demo always looks current.

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeSeed() {
  let n = 0;
  const id = () => 'seed' + (++n);
  // rv(author, author in Khmer, gender for the picture, reviewer account age, stars, text, days ago, proof of purchase)
  const rv = (author, authorKh, g, accountAgeDays, rating, text, ago, verifiedPurchase) =>
    ({ id: id(), author, authorKh, g, accountAgeDays, rating, text, date: daysAgo(ago), verifiedPurchase });
  const rp = (category, description, amount, payment, ago, status, reporter = 'Community member') =>
    ({ id: id(), category, description, amount, payment, date: daysAgo(ago), status, reporter, evidence: [] });

  return {
    version: 3,
    verifications: [
      { id: id(), sellerId: 'urban-sole', type: 'business', date: daysAgo(2), status: 'pending', note: 'Uploaded certificate from the Ministry of Commerce online registration' },
    ],
    sellers: [
      // ---- Shops that trade on the TrustCheck marketplace (linked to rok.js by rokShop id) ----
      {
        id: 'motoparts-kh', rokShop: 1,
        name: 'MotoParts KH', kh: 'ហាងគ្រឿងបន្លាស់ម៉ូតូ MotoParts KH',
        category: 'Motor parts', area: 'Near Olympic Market, Phnom Penh',
        website: '', phone: '+855 12 000 101', social: '@motopartskh (Facebook)',
        yearsActive: 5,
        verification: { business: true, identity: false, contact: true },
        secureCheckout: true, returnPolicy: false,
        reviews: [
          rv('Sokha L.', 'លឹម សុខា', 'f', 640, 5, 'ខ្សែក្រវ៉ាត់ K35 ដើមពិតប្រាកដ លេខកូដគ្រឿងត្រូវនឹងកាតាឡុក Honda។ មកយកបានក្នុងថ្ងៃតែម្តង។', 3, true),
          rv('Bunthoeun R.', 'រស់ ប៊ុនធឿន', 'm', 1200, 5, 'ជាងបង្ហាញគ្រឿងចាស់ និងគ្រឿងថ្មីឲ្យខ្ញុំមើលមុនដំឡើង។ តម្លៃសមរម្យ មិនឡើងថ្លៃពេលដឹងថាខ្ញុំត្រូវការបន្ទាន់។', 21, true),
          rv('Lida P.', 'ពៅ លីដា', 'f', 380, 4, 'Good stock of Click and Scoopy parts. A bit crowded on Sunday morning, but worth the wait.', 48, true),
          rv('Kosal V.', 'វង្ស កុសល', 'm', 900, 5, 'ទិញបន្ទះហ្វ្រាំងខុសលេខ ហាងប្តូរឲ្យភ្លាមៗដោយមិនយកថ្លៃបន្ថែម។', 80, true),
        ],
        reports: [],
      },
      {
        id: 'tech-corner', rokShop: 2,
        name: 'Tech Corner', kh: 'ហាងកុំព្យូទ័រ Tech Corner',
        category: 'Electronics', area: 'BKK1, Phnom Penh',
        website: 'https://techcorner-pp.com', phone: '+855 16 000 220', social: '@techcornerpp',
        yearsActive: 3,
        verification: { business: true, identity: false, contact: true },
        secureCheckout: true, returnPolicy: true,
        reviews: [
          rv('Mealea S.', 'សុខ មាលា', 'f', 450, 5, 'Dock USB-C ដំណើរការល្អជាមួយ laptop របស់ខ្ញុំ។ ហាងតេស្តឲ្យមើលនៅមុខហាងមុនពេលបង់លុយ។', 9, true),
          rv('Arun T.', 'ទេព អរុណ', 'm', 700, 3, 'Product works, but the 6-month warranty card was missing from the box. They sent a photo of it on Telegram two days later.', 33, true),
          rv('Piseth H.', 'ហេង ពិសិដ្ឋ', 'm', 300, 4, 'តម្លៃថ្លៃជាងទិញអនឡាញបន្តិច ប៉ុន្តែទំនិញពិត មានវិក្កយបត្រ និងបង់តាម KHQR បាន។', 60, true),
        ],
        reports: [],
      },
      {
        id: 'urban-sole', rokShop: 3,
        name: 'Urban Sole', kh: 'ហាងស្បែកជើង Urban Sole',
        category: 'Fashion · shoes', area: 'Toul Kork, Phnom Penh',
        website: '', phone: '+855 10 000 318', social: '@urbansole.pp (Instagram)',
        yearsActive: 0.8,
        verification: { business: false, identity: true, contact: true },
        secureCheckout: true, returnPolicy: false,
        reviews: [
          rv('Dara C.', 'ចាន់ តារា', 'm', 520, 4, 'មានស្បែកជើង Gel-Kayano លេខ 43 ប្រអប់ និង tag មើលទៅដូចរបស់ដើម។ អ្នកលក់ពន្យល់ច្បាស់។', 7, true),
          rv('sneakerfan01', '', 'm', 5, 5, 'ល្អណាស់!!! ណែនាំ 100%', 4, false),
          rv('Rotha K.', 'កែវ រដ្ឋា', 'f', 410, 2, 'បាតស្បែកជើងរបើកក្រោយពាក់បានពីរសប្តាហ៍ ហាងឲ្យតែ store credit មិនសងលុយវិញទេ។', 26, true),
        ],
        reports: [
          rp('misleading_product', 'ប្រកាសលក់ថា "ដើម ១០០%" ប៉ុន្តែស្លាកលេខ និងថ្នេរ មិនដូចស្បែកជើងដើមដែលខ្ញុំធ្លាប់ពាក់ទេ។', 70, 'Cash on delivery', 12, 'pending'),
        ],
      },
      {
        id: 'city-moto-supply', rokShop: 4,
        name: 'City Moto Supply', kh: 'ហាងគ្រឿងម៉ូតូ City Moto Supply',
        category: 'Motor parts', area: 'Toul Kork, Phnom Penh',
        website: '', phone: '+855 89 000 455', social: '@citymotosupply',
        yearsActive: 2,
        verification: { business: true, identity: false, contact: true },
        secureCheckout: true, returnPolicy: true,
        reviews: [
          rv('Vanna S.', 'ស៊ុន វណ្ណា', 'f', 610, 4, 'ច្រវាក់ និងស្ពឺ ដឹកមកដល់ព្រឹកស្អែក។ គ្រឿងដើម ប៉ុន្តែវេចខ្ចប់ធម្មតាពេក។', 14, true),
          rv('Sophal M.', 'ម៉ៅ សុផល', 'm', 330, 4, 'Staff explained which oil grade suits my Honda Dream instead of just selling the most expensive one.', 52, true),
        ],
        reports: [],
      },

      // ---- Other online sellers (Facebook pages, Telegram, websites) ----
      {
        id: 'sovann-gadget',
        name: 'Sovann Gadget House', kh: 'ហាង សុវណ្ណ ហ្គាជែត',
        category: 'Electronics', area: 'Mao Tse Toung Blvd, Phnom Penh',
        website: 'https://sovanngadget.com', phone: '+855 12 000 678', social: '@sovanngadget',
        yearsActive: 6,
        verification: { business: true, identity: true, contact: true },
        secureCheckout: true, returnPolicy: true,
        reviews: [
          rv('Sokunthea P.', 'ព្រំ សុគន្ធា', 'f', 900, 5, 'ទិញឆ្នាំងសាក 65W លេខសៀរៀលឆែកឃើញនៅលើគេហទំព័រក្រុមហ៊ុនផលិតត្រឹមត្រូវ។ ដឹកដល់ផ្ទះក្នុងពីរថ្ងៃ។', 12, true),
          rv('Dara M.', 'មាស ដារ៉ា', 'm', 1500, 4, 'Box was a little dented, but the headphones were fine and support replied the same day.', 30, true),
          rv('Leakhena K.', 'ខៀវ លក្ខិណា', 'f', 420, 5, 'ទិញលើកទីបីហើយ។ ធានា power bank ខូច ហាងប្តូរថ្មីឲ្យដោយមិនសួរច្រើន។', 45, true),
          rv('Vichet S.', 'សៅ វិចិត្រ', 'm', 760, 3, 'ទំនិញពិត ប៉ុន្តែដឹកយូរ ៩ ថ្ងៃ ទៅខេត្តកំពង់ចាម មិនមែន ៣ ថ្ងៃដូចសន្យាទេ។', 60, true),
        ],
        reports: [],
      },
      {
        id: 'deal-khmer-24h',
        name: 'Deal Khmer 24h', kh: 'ដីល ខ្មែរ ២៤ម៉ោង',
        category: 'Phones & electronics', area: 'Unknown · Facebook page only',
        website: 'http://dealkhmer24h.xyz', phone: '', social: '@dealkhmer24h (Facebook / Telegram)',
        yearsActive: 0.2,
        verification: { business: false, identity: false, contact: false },
        secureCheckout: false, returnPolicy: false,
        reviews: [
          rv('happybuyer22', '', 'f', 3, 5, 'ល្អណាស់!!! ណែនាំ 100%', 6, false),
          rv('sopheak_99', '', 'm', 2, 5, 'អ្នកលក់ល្អណាស់ ទំនិញល្អណាស់!!!', 6, false),
          rv('deal_lover', '', 'm', 4, 5, 'BEST SELLER ល្អណាស់ ណែនាំ!!!', 6, false),
          rv('mony.kh', '', 'f', 5, 5, 'ល្អណាស់ ណែនាំ 100%!', 6, false),
          rv('Rithy N.', 'នួន រិទ្ធី', 'm', 650, 1, 'ផ្ទេរ ABA $120 កក់ទូរស័ព្ទបញ្ចុះតម្លៃ 70% ហើយពួកគេ block ខ្ញុំនៅ Telegram ភ្លាម។ មិនដែលបានទំនិញទេ។', 4, true),
          rv('Malis T.', 'ទូច ម៉ាលីស', 'f', 1100, 1, 'They asked me to pay outside the page to "get the discount". Money gone, and no tracking number was ever sent.', 2, true),
        ],
        reports: [
          rp('payment_scam', 'ឲ្យផ្ទេរប្រាក់ពេញតាម ABA មុនពេលដឹក ហើយលែងឆ្លើយតប។ ឈ្មោះគណនីទទួលប្រាក់មិនដូចឈ្មោះ page ទេ។', 120, 'ABA / KHQR transfer', 4, 'verified'),
          rp('non_delivery', 'Paid for two pairs of earbuds by Wing. The tracking number they sent belongs to someone else\'s parcel.', 58, 'Wing', 9, 'verified'),
          rp('fake_reviews', 'ការវាយតម្លៃ ៥ ផ្កាយទាំងអស់ ត្រូវបានបង្ហោះនៅថ្ងៃតែមួយ ដោយគណនីដែលទើបបង្កើតក្នុងសប្តាហ៍នោះ។', 0, 'Did not pay', 6, 'verified'),
          rp('payment_scam', 'ទាមទារឲ្យបង់ USDT ដើម្បី "ជៀសវាងថ្លៃសេវា" ហើយ block ខ្ញុំក្រោយពេលបង់រួច។', 310, 'Crypto', 1, 'pending'),
        ],
      },
      {
        id: 'phsar-baitong',
        name: 'Phsar Baitong Organic', kh: 'ផ្សារបៃតង សរីរាង្គ',
        category: 'Food & groceries', area: 'Farm in Kampong Speu · delivers to Phnom Penh',
        website: 'https://phsarbaitong.com', phone: '+855 23 000 112', social: '@phsarbaitong',
        yearsActive: 4,
        verification: { business: true, identity: true, contact: true },
        secureCheckout: true, returnPolicy: true,
        reviews: [
          rv('Bopha L.', 'លី បុប្ផា', 'f', 800, 5, 'បន្លែស្រស់រៀងរាល់សប្តាហ៍។ ស្វាយមួយប្រអប់ជាំ ហាងសងប្រាក់វិញដោយមិនចាំបាច់សួរពីរដង។', 5, true),
          rv('Kevin R.', '', 'm', 210, 4, 'Good quality and the delivery window is reliable. Slightly more expensive than the market.', 18, true),
          rv('Nary C.', 'ចិន ណារី', 'f', 1300, 5, 'ស្លាកសញ្ញាបង្ហាញឈ្មោះកសិដ្ឋានដែលដាំបន្លែនីមួយៗ។ ទិញអស់មួយឆ្នាំហើយ មិនដែលមានបញ្ហា។', 40, true),
        ],
        reports: [],
      },
      {
        id: 'srey-sart-boutique',
        name: 'Srey Sart Boutique', kh: 'ហាង ស្រីស្អាត',
        category: 'Fashion', area: 'Facebook Live seller · Phnom Penh',
        website: '', phone: '+855 97 000 2233', social: '@sreysart.boutique (Facebook)',
        yearsActive: 2,
        verification: { business: false, identity: true, contact: true },
        secureCheckout: false, returnPolicy: true,
        reviews: [
          rv('Srey Mom', 'សុខ ស្រីមុំ', 'f', 520, 4, 'អាវរ៉ូបសមល្អ ពណ៌ខ្មៅជាងក្នុង live បន្តិច។ អ្នកលក់ឆ្លើយតបលឿន។', 10, true),
          rv('Ana V.', '', 'f', 340, 2, 'The fabric is much thinner than it looked in the live video. They offered an exchange, not a refund.', 22, true),
          rv('Pich K.', 'កែវ ពេជ្រ', 'f', 610, 5, 'ឆ្លើយតបលឿនតាម Messenger បង់ប្រាក់ពេលទទួលទំនិញ គ្មានបញ្ហាអ្វីទេ។', 35, false),
          rv('Theary O.', 'អ៊ុក ធារី', 'f', 950, 4, 'កាបូបស្អាត ថ្នេររឹងមាំ សមនឹងតម្លៃ។', 70, true),
        ],
        reports: [
          rp('misleading_product', 'រូបភាពក្នុង live ត្រូវបានកែពណ៌ អាវពិតជាក្រណាត់ផ្សេងពីអ្វីដែលបានពិពណ៌នា។', 25, 'Cash on delivery', 20, 'pending'),
        ],
      },
      {
        id: 'cheap-phone-kh',
        name: 'Cheap Phone KH Outlet', kh: 'ទូរស័ព្ទថោក KH Outlet',
        category: 'Phones', area: 'Unknown · Telegram channel',
        website: 'http://cheapphone-kh-outlet.top', phone: '', social: '@cheapphonekh_outlet (Telegram)',
        yearsActive: 0.4,
        verification: { business: false, identity: false, contact: false },
        secureCheckout: false, returnPolicy: false,
        reviews: [
          rv('jenny_shop', '', 'f', 7, 5, 'លឿនណាស់!!! ល្អណាស់', 15, false),
          rv('Visal P.', 'ប៉ាង វិសាល', 'm', 820, 1, 'ទូរស័ព្ទ "ថ្មីក្នុងប្រអប់" តាមពិតជាទូរស័ព្ទជួសជុលរួច ប្តូរអេក្រង់ក្លែង។ ហាងមិនព្រមសងប្រាក់វិញ។', 11, true),
        ],
        reports: [
          rp('payment_scam', 'ឲ្យកក់ប្រាក់ $200 តាម ABA ដើម្បី "ទុកម៉ាស៊ីន" ក្រោយមកបាត់ខ្លួន លុប channel ចោល។', 200, 'ABA / KHQR transfer', 14, 'verified'),
          rp('misleading_product', 'Sold a used phone as brand new; the IMEI shows it was first activated in 2022.', 450, 'ACLEDA transfer', 11, 'verified'),
          rp('fake_seller', 'Uses product photos copied from another shop\'s Facebook page. The shop address they gave in Chbar Ampov does not exist.', 0, 'Did not pay', 3, 'pending'),
        ],
      },
      {
        id: 'sneaker-pp-168',
        name: 'Sneaker PP 168', kh: 'ស្នីកឃ័រ ភ្នំពេញ ១៦៨',
        category: 'Fashion · shoes', area: 'TikTok & Facebook seller',
        website: 'https://facebook.com/sneakerpp168', phone: '+855 88 000 4321', social: '@sneakerpp168',
        yearsActive: 1.5,
        verification: { business: false, identity: false, contact: true },
        secureCheckout: false, returnPolicy: false,
        reviews: [
          rv('Ratha S.', 'សេង រដ្ឋា', 'm', 400, 2, 'លក់ថាជាស្បែកជើងដើម ប៉ុន្តែស្លាកប្រអប់ និងថ្នេរបង្ហាញថាជារបស់ក្លែងបន្លំ។', 8, true),
          rv('kicks4u', '', 'm', 6, 5, '100% original!!! អ្នកលក់ល្អណាស់', 9, false),
          rv('Leakhena D.', 'ឌី លក្ខិណា', 'f', 720, 3, 'Shoes are okay for daily wear, but definitely not the authentic version they advertised.', 25, true),
          rv('Tola B.', 'ប៊ុន តុលា', 'm', 550, 4, 'ដឹកលឿន ហើយឆ្លើយគ្រប់សំណួរដែលខ្ញុំសួរ។', 50, true),
        ],
        reports: [
          rp('misleading_product', 'ផ្សាយថាជាស្បែកជើងដើមមាន "វិញ្ញាបនបត្រ" តែវិញ្ញាបនបត្រគ្រាន់តែជាក្រដាសព្រីន ហើយស្បែកជើងជារបស់ក្លែង។', 95, 'Wing', 8, 'verified'),
          rp('misleading_product', 'Replica shoes sold at almost full retail price as originals.', 110, 'ABA / KHQR transfer', 30, 'verified'),
        ],
      },
      {
        id: 'ponleu-home',
        name: 'Ponleu Home Decor', kh: 'ពន្លឺ គ្រឿងតុបតែងផ្ទះ',
        category: 'Home & living', area: 'Sen Sok, Phnom Penh',
        website: 'https://ponleuhome.store', phone: '+855 15 000 330', social: '@ponleuhome',
        yearsActive: 3,
        verification: { business: true, identity: false, contact: true },
        secureCheckout: true, returnPolicy: true,
        reviews: [
          rv('Mony A.', 'អ៊ឹម មុន្នី', 'f', 380, 5, 'ចង្កៀងស្អាតដូចក្នុងរូបភាព។ សៀវភៅណែនាំដំឡើងច្បាស់ ងាយយល់។', 7, true),
          rv('Daniel W.', '', 'm', 900, 3, 'Nice products, but the refund for a cracked vase took three weeks to reach my ABA account.', 28, true),
          rv('Kanha S.', 'ស៊ាង កញ្ញា', 'f', 230, 4, 'ខ្នើយស្អាត ដឹកយឺតមួយថ្ងៃ ប៉ុន្តែហាងប្រាប់មុន។', 55, true),
        ],
        reports: [],
      },
      {
        id: 'rithy-phone-repair',
        name: 'Rithy Phone Repair', kh: 'ជួសជុលទូរស័ព្ទ រិទ្ធី',
        category: 'Phone repair & parts', area: 'Orussey Market, Phnom Penh',
        website: '', phone: '+855 70 000 789', social: '@rithyphonerepair',
        yearsActive: 1,
        verification: { business: false, identity: true, contact: true },
        secureCheckout: false, returnPolicy: false,
        reviews: [
          rv('Seyha N.', 'នាង សីហា', 'm', 300, 4, 'ប្តូរអេក្រង់រួចក្នុងមួយម៉ោង ថោកជាងហាងក្នុងផ្សារទំនើប។', 16, true),
          rv('Jonas E.', '', 'm', 120, 3, 'The battery they installed drains faster than expected; they offered to check it again for free.', 40, false),
        ],
        reports: [],
      },
    ],
  };
}
