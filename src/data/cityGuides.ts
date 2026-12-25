/**
 * In-depth travel guides for selected cities. A city with an entry here gets
 * the long version of its page: overview, best time to visit, where to stay,
 * a 3-day itinerary, getting around and tips.
 *
 * Links are added automatically:
 *  - each area in `stay` gets a Booking.com hotel search for that area;
 *  - each itinerary stop with `book` gets a GetYourGuide search for that text.
 *
 * Keep facts that change often (prices, opening hours) out of the text, and
 * update `updated` when you review a guide.
 */
export interface Stop {
  text: string;
  /** GetYourGuide search for a "Book" link next to this stop. */
  book?: string;
}

export interface CityGuide {
  updated: string; // "YYYY-MM"
  /** 2–3 short paragraphs. */
  overview: string[];
  bestTime: { summary: string; seasons: [label: string, text: string][] };
  stay: { area: string; bestFor: string; text: string }[];
  itinerary: { title: string; stops: Stop[] }[];
  gettingAround: string[];
  tips: string[];
}

export const CITY_GUIDES: Record<string, CityGuide> = {
  lisbon: {
    updated: '2026-12',
    overview: [
      'Lisbon spills over seven hills above the wide Tagus estuary: pastel houses, tiled façades, yellow trams grinding up impossible slopes and viewpoints (miradouros) at the top of almost every climb.',
      'Three full days cover the historic centre, Belém and a day trip to the palaces of Sintra. With a fourth day, add the beaches of Cascais or the Atlantic coast.',
    ],
    bestTime: {
      summary:
        'The best months are March to May and September to October: warm, mostly sunny days, comfortable for walking the hills, and smaller crowds than in summer.',
      seasons: [
        ['Spring (Mar–May)', 'Mild and green, around 18–23 °C. Ideal for walking; occasional showers in March.'],
        ['Summer (Jun–Aug)', 'Hot and dry, often around 28 °C and sometimes much hotter, with the most visitors. In June the Santo António festivals fill Alfama with sardine grills and street parties.'],
        ['Autumn (Sep–Oct)', 'Still beach weather in September, warm sea, fewer crowds. Rain returns from late October.'],
        ['Winter (Nov–Feb)', 'Mild (about 15 °C) but rainier, with the lowest hotel prices and quiet sights.'],
      ],
    },
    stay: [
      { area: 'Baixa and Chiado', bestFor: 'First-time visitors', text: 'The flat, central grid between the river and the hills. Shops, cafés and metro stations everywhere; you can walk to most sights.' },
      { area: 'Alfama', bestFor: 'Atmosphere', text: 'The oldest quarter: a maze of alleys, fado houses and viewpoints below the castle. Charming, but steep, with many stairs; hard with heavy luggage.' },
      { area: 'Bairro Alto and Príncipe Real', bestFor: 'Nightlife and boutique hotels', text: 'Bairro Alto is the bar district, loud until late. Neighbouring Príncipe Real is calmer, with gardens, design shops and boutique hotels.' },
      { area: 'Avenida da Liberdade', bestFor: 'Luxury', text: "Lisbon's grand tree-lined boulevard, with five-star hotels, designer shops and a metro line, ten minutes' walk from the centre." },
      { area: 'Cais do Sodré', bestFor: 'Going out and day trips', text: 'Riverside, with the Time Out Market and lively bars, plus the train to Belém and Cascais and ferries across the Tagus.' },
    ],
    itinerary: [
      {
        title: 'Historic centre and Alfama',
        stops: [
          { text: 'Start at Praça do Comércio, the grand riverside square, and walk through the Rua Augusta arch into the Baixa.' },
          { text: 'Ride up to São Jorge Castle for views over the rooftops and the river.', book: 'São Jorge Castle Lisbon' },
          { text: 'Wander down through Alfama via the Santa Luzia and Portas do Sol viewpoints and the cathedral (Sé).' },
          { text: 'In the evening, have dinner with live fado in an Alfama tavern.', book: 'Fado show Lisbon' },
        ],
      },
      {
        title: 'Belém and the riverside',
        stops: [
          { text: 'Take tram 15 or the train to Belém. Visit Jerónimos Monastery, a masterpiece of Manueline architecture.', book: 'Jerónimos Monastery tickets' },
          { text: 'Walk to the Belém Tower and the Monument to the Discoveries, then queue for warm pastéis de nata at the historic Belém bakery.', book: 'Belém Tower tickets' },
          { text: 'Follow the river east past the MAAT museum, then browse LX Factory, a former factory full of shops and restaurants.' },
          { text: 'Finish with sunset at the São Pedro de Alcântara viewpoint or on a Tagus sailing trip.', book: 'Lisbon sunset sailing' },
        ],
      },
      {
        title: 'Day trip to Sintra',
        stops: [
          { text: 'Take the train from Rossio station (about 40 minutes) to Sintra, or join a tour that also covers the coast.', book: 'Sintra day trip from Lisbon' },
          { text: 'Visit the colourful Pena Palace and its park; go early, it is the busiest sight.', book: 'Pena Palace tickets' },
          { text: 'Explore Quinta da Regaleira, with its initiation well and tunnels, and the walls of the Moorish Castle.', book: 'Quinta da Regaleira tickets' },
          { text: 'On the way back, stop at Cabo da Roca, the westernmost point of mainland Europe, and Cascais.' },
        ],
      },
    ],
    gettingAround: [
      'From the airport, the red metro line reaches the centre in about 20–25 minutes (change at Alameda or São Sebastião). A taxi or ride-hailing car takes 15–25 minutes depending on traffic.',
      'Load a rechargeable Viva Viagem card for the metro, trams, buses and trains. The Lisboa Card adds unlimited transport and free entry to several sights.',
      'Tram 28 is famous but packed; ride it early in the morning, or take tram 12 or 24 instead. Watch for pickpockets.',
      'Trains to Sintra leave from Rossio; trains to Belém and Cascais leave from Cais do Sodré.',
    ],
    tips: [
      'Wear shoes with grip: the white limestone pavements (calçada) are slippery, especially when wet.',
      'Book Jerónimos Monastery and Pena Palace in advance in high season.',
      'Many museums and monuments close on Mondays.',
      'Bread, olives and cheese put on the table before a meal (couvert) are charged if you eat them; you can send them back.',
    ],
  },

  porto: {
    updated: '2026-12',
    overview: [
      'Porto tumbles down granite hillsides to the Douro River: tiled churches, narrow lanes, iron bridges and, across the water in Vila Nova de Gaia, the cellars where port wine has aged for centuries.',
      'Two days are enough for the city itself; plan a third for the terraced vineyards of the Douro Valley.',
    ],
    bestTime: {
      summary:
        'May to June and September to October are the sweet spot: warm, mostly dry weather without the peak-summer crowds. Late September is grape-harvest time in the Douro Valley.',
      seasons: [
        ['Spring (Mar–May)', 'Mild, around 17–21 °C, with some rain early in the season.'],
        ['Summer (Jun–Aug)', 'Warm rather than hot (about 25 °C) thanks to the Atlantic. On the night of 23 June the São João festival takes over the whole city with fireworks and street parties.'],
        ['Autumn (Sep–Oct)', 'Harvest season in the Douro, pleasant days, and quieter streets.'],
        ['Winter (Nov–Feb)', 'Cool and often rainy, but cosy, cheap and uncrowded.'],
      ],
    },
    stay: [
      { area: 'Ribeira', bestFor: 'Views and atmosphere', text: 'The UNESCO-listed riverfront: colourful houses, terraces and the Dom Luís I bridge outside your window. Steep and busy at night.' },
      { area: 'Baixa and Aliados', bestFor: 'First-time visitors', text: 'The central district around Avenida dos Aliados and São Bento station, with good transport, and walkable to everything.' },
      { area: 'Cedofeita and Bombarda', bestFor: 'A local feel', text: 'The arts district: galleries, independent shops, cafés and good-value guesthouses, a short walk from the centre.' },
      { area: 'Vila Nova de Gaia', bestFor: 'Port lovers', text: 'Across the river among the port cellars, with the best views of Porto itself. Cross the bridge on foot to reach the old town.' },
      { area: 'Foz do Douro', bestFor: 'The seaside', text: 'Where the Douro meets the Atlantic: promenades, beaches and seafood restaurants, about 20–30 minutes from the centre by tram or bus.' },
    ],
    itinerary: [
      {
        title: 'Old town and the river',
        stops: [
          { text: "Admire the blue-and-white tiles inside São Bento station, then climb to the cathedral (Sé) for views over the rooftops." },
          { text: 'Climb the Clérigos Tower, the symbol of the city.', book: 'Clérigos Tower tickets' },
          { text: 'Visit Livraria Lello, the ornate bookshop; entry is by timed ticket.', book: 'Livraria Lello' },
          { text: 'Walk down to Ribeira for sunset by the river and dinner on a terrace.', book: 'Porto walking tour' },
        ],
      },
      {
        title: 'Port wine and bridges',
        stops: [
          { text: 'Cross the top deck of the Dom Luís I bridge to the Jardim do Morro viewpoint in Gaia.' },
          { text: 'Tour a port cellar and taste tawny, ruby and white ports.', book: 'Port wine cellar tour Porto' },
          { text: 'Take a "six bridges" cruise along the Douro.', book: 'Porto six bridges cruise' },
          { text: "In the evening, try a francesinha, Porto's legendary meat-and-cheese sandwich." },
        ],
      },
      {
        title: 'Day trip to the Douro Valley',
        stops: [
          { text: 'Head up the valley to its terraced vineyards, one of the oldest demarcated wine regions in the world.', book: 'Douro Valley tour from Porto' },
          { text: 'Taste wine at a family quinta and have lunch with a view of the river.' },
          { text: 'Many tours include a short boat trip on the river; in summer you can also take the scenic train along the river from São Bento.' },
        ],
      },
    ],
    gettingAround: [
      'From the airport, metro line E (violet) runs to the centre (Trindade) in about 30 minutes. Buy a rechargeable Andante card.',
      'The centre is compact but very hilly. The Guindais funicular links Ribeira with Batalha at the top.',
      'Historic tram line 1 runs along the river to Foz do Douro, a lovely ride.',
    ],
    tips: [
      'Bring comfortable shoes: streets are steep and cobbled.',
      "Livraria Lello's ticket price can be deducted from a book purchase.",
      'Book Douro Valley tours ahead during harvest season (September–October).',
      'Try a bifana (pork sandwich) and fresh grilled fish in Matosinhos, just north of Foz.',
    ],
  },

  rome: {
    updated: '2026-12',
    overview: [
      'Rome layers nearly three thousand years of history: the Colosseum and the Forum, Renaissance churches, baroque fountains and the Vatican, all within walking distance of trattorias serving carbonara and cacio e pepe.',
      'Three days give you ancient Rome, the Vatican and the historic centre at a good pace. Booking the big sights ahead saves hours in queues.',
    ],
    bestTime: {
      summary:
        'April to May and mid-September to October offer warm, pleasant weather (around 20–27 °C) for long days of walking. Summer is hot and crowded; winter is mild and the quietest time.',
      seasons: [
        ['Spring (Apr–May)', 'Ideal weather and blooming gardens, but busy, especially around Easter when the Vatican draws huge crowds.'],
        ['Summer (Jun–Aug)', 'Hot, often above 30 °C. Around mid-August (Ferragosto) many locals leave and some family-run restaurants close.'],
        ['Autumn (Sep–Oct)', 'Warm days, softer light, and the start of the wine and truffle season.'],
        ['Winter (Nov–Feb)', 'Mild with some rain, short queues, and a Christmas market in Piazza Navona.'],
      ],
    },
    stay: [
      { area: 'Centro Storico', bestFor: 'First-time visitors', text: 'Around the Pantheon and Piazza Navona: step out of your hotel and into the postcard. The priciest area, and lively at night.' },
      { area: 'Trastevere', bestFor: 'Food and charm', text: 'Cobbled lanes, ivy-covered houses and some of the best trattorias. Atmospheric and busy at night, with no metro.' },
      { area: 'Monti', bestFor: 'Boutique stays near the Colosseum', text: 'A trendy village of wine bars and vintage shops, walking distance from the Colosseum, with a metro station (Cavour).' },
      { area: 'Prati', bestFor: 'Quiet nights near the Vatican', text: 'An elegant, residential area beside the Vatican, with good restaurants, calm streets and metro line A.' },
      { area: 'Termini and Esquilino', bestFor: 'Budgets and transport', text: "Around the main station: the most affordable hotels and direct trains to the airport, but less charming; keep an eye on your belongings." },
    ],
    itinerary: [
      {
        title: 'Ancient Rome',
        stops: [
          { text: 'Visit the Colosseum, then the Roman Forum and Palatine Hill on the same combined ticket. Entry is by time slot.', book: 'Colosseum Roman Forum tour' },
          { text: "Climb the Capitoline Hill for the view over the Forum and Michelangelo's piazza." },
          { text: 'Have dinner in Monti, or take a food tour.', book: 'Rome food tour' },
        ],
      },
      {
        title: 'The Vatican and Trastevere',
        stops: [
          { text: 'Visit the Vatican Museums and the Sistine Chapel. Book a time slot, and go early or late in the day.', book: 'Vatican Museums Sistine Chapel tickets' },
          { text: "Enter St Peter's Basilica and climb the dome for the best view in Rome.", book: "St Peter's Basilica dome climb" },
          { text: "Walk along the Tiber past Castel Sant'Angelo.", book: "Castel Sant'Angelo tickets" },
          { text: 'Spend the evening in Trastevere, for dinner and a drink in Piazza di Santa Maria.', book: 'Trastevere food tour' },
        ],
      },
      {
        title: 'Fountains, piazzas and gardens',
        stops: [
          { text: 'Visit the Trevi Fountain early in the morning, before the crowds, then the Pantheon (entry is ticketed).', book: 'Pantheon tickets' },
          { text: "Wander to Piazza Navona and Campo de' Fiori, then to the Spanish Steps." },
          { text: 'In the afternoon, see Villa Borghese and the Borghese Gallery, where reservations are required.', book: 'Borghese Gallery tickets' },
        ],
      },
    ],
    gettingAround: [
      'From Fiumicino airport, the Leonardo Express train reaches Termini station in about 32 minutes; the regional FL1 line is cheaper and stops at Trastevere. From Ciampino, airport buses run to Termini.',
      'The metro (lines A, B and C) is handy for the Vatican, the Colosseum and the Spanish Steps, but the historic centre is best on foot.',
      'You can tap a contactless bank card at metro gates and on buses.',
    ],
    tips: [
      'Cover your shoulders and knees to enter churches and the Vatican.',
      'The Vatican Museums are closed on most Sundays, except the last Sunday of the month, which is free and extremely busy.',
      "Refill your water bottle at the free drinking fountains (nasoni) all over the city.",
      'A cover charge (coperto) on the bill is normal in restaurants.',
    ],
  },

  paris: {
    updated: '2026-12',
    overview: [
      'Paris rewards both checklists and wandering: the Eiffel Tower and the Louvre, but also café terraces, covered passages, markets and evening walks along the Seine.',
      "Three days cover the main sights; add a fourth for Versailles. Book timed tickets for the big museums and the Eiffel Tower's summit well in advance.",
    ],
    bestTime: {
      summary:
        'April to June and September to October are the most pleasant: mild temperatures, long evenings and parks at their best. Summer is busy; winter is cold but festive.',
      seasons: [
        ['Spring (Apr–Jun)', 'Blossoms, terrace season and long days. The Fête de la Musique on 21 June brings free concerts to every corner.'],
        ['Summer (Jul–Aug)', 'Warm to hot and busy with visitors; many Parisians leave in August. Fireworks at the Eiffel Tower on 14 July.'],
        ['Autumn (Sep–Oct)', 'Golden parks, cultural season starting, fewer crowds than in summer.'],
        ['Winter (Nov–Mar)', 'Cold and grey, but Christmas lights, markets and short museum queues.'],
      ],
    },
    stay: [
      { area: 'Le Marais', bestFor: 'Central and lively', text: 'Historic mansions, boutiques, falafel shops and bars in the 3rd and 4th arrondissements, walkable to Notre-Dame and the Louvre.' },
      { area: 'Saint-Germain-des-Prés', bestFor: 'Classic Paris', text: 'The elegant Left Bank of literary cafés, galleries and chic shops. Central and pricey.' },
      { area: 'Latin Quarter', bestFor: 'Value in the centre', text: 'Student energy, bookshops and bistros around the Sorbonne, close to Notre-Dame and the Luxembourg Gardens.' },
      { area: 'Montmartre', bestFor: 'Village charm', text: 'Cobbled hills, artists and views from Sacré-Cœur. Cheaper, but further out and steep.' },
      { area: 'Eiffel Tower and the 7th', bestFor: 'Views and quiet', text: 'A calm, elegant area with Eiffel Tower views and good markets, though with little nightlife.' },
      { area: 'Canal Saint-Martin', bestFor: 'A local scene', text: "Trendy bars, bakeries and canal-side picnics in the 10th, with good value for money." },
    ],
    itinerary: [
      {
        title: 'Islands, Notre-Dame and the Louvre',
        stops: [
          { text: "Start on the Île de la Cité with Notre-Dame, restored and reopened, and the stained glass of the Sainte-Chapelle.", book: 'Sainte-Chapelle tickets' },
          { text: 'Wander the Latin Quarter, then cross to the Louvre, which needs a timed ticket.', book: 'Louvre Museum tickets' },
          { text: 'Stroll through the Tuileries Garden to Place de la Concorde at sunset.' },
        ],
      },
      {
        title: 'The Eiffel Tower and the Seine',
        stops: [
          { text: 'Go up the Eiffel Tower in the morning; summit tickets sell out early.', book: 'Eiffel Tower summit tickets' },
          { text: 'Cross to the Trocadéro for the classic photo, then visit the Musée d\'Orsay, home to the Impressionists.', book: "Musée d'Orsay tickets" },
          { text: 'End the day with a Seine cruise at dusk, when the tower sparkles.', book: 'Seine river cruise' },
        ],
      },
      {
        title: 'Montmartre and the Marais, or Versailles',
        stops: [
          { text: 'Climb to Sacré-Cœur and Place du Tertre, then wander the backstreets of Montmartre.', book: 'Montmartre walking tour' },
          { text: 'In the afternoon, explore the Marais and Place des Vosges, the oldest square in Paris.' },
          { text: 'Or spend the day at the Palace of Versailles (about 40 minutes by RER C; closed on Mondays).', book: 'Versailles tickets' },
        ],
      },
    ],
    gettingAround: [
      'From Charles de Gaulle airport, the RER B train reaches Gare du Nord and Châtelet in about 35 minutes. From Orly, metro line 14 runs straight to the centre.',
      'The metro is the fastest way around. Use a Navigo Easy card or buy tickets in the Bonjour RATP app.',
      'Many sights are close together along the Seine, so walking between them is often quicker than the metro.',
    ],
    tips: [
      'The Louvre closes on Tuesdays; Versailles and the Musée d\'Orsay close on Mondays.',
      'Always greet shop and café staff with "Bonjour" before anything else.',
      'Service is included in restaurant bills; leaving a little extra is optional.',
      'Watch your bags on the metro and around the busiest sights.',
    ],
  },

  barcelona: {
    updated: '2026-12',
    overview: [
      "Barcelona combines Gaudí's extraordinary buildings, a medieval old town and city beaches, with a food scene running from market counters to late-night tapas.",
      'Three days cover the Gaudí highlights, the old town and Montjuïc or Montserrat. Book the popular sights ahead, as they sell out.',
    ],
    bestTime: {
      summary:
        "May to June and September to October are best: beach weather without the peak crowds and the humid heat of high summer. La Mercè, the city's biggest festival, takes place around 24 September.",
      seasons: [
        ['Spring (Mar–May)', 'Mild and sunny, around 17–23 °C. Ideal for sightseeing.'],
        ['Summer (Jun–Aug)', 'Hot, humid and at its busiest. On the night of 23 June, Sant Joan is celebrated with fireworks and beach parties.'],
        ['Autumn (Sep–Oct)', 'Warm sea, festivals, and fewer visitors than in summer.'],
        ['Winter (Nov–Feb)', 'Cool but often sunny, with lower prices and short queues.'],
      ],
    },
    stay: [
      { area: 'Gothic Quarter', bestFor: 'History on your doorstep', text: 'Medieval lanes around the cathedral, in the heart of everything. Atmospheric, but can be noisy.' },
      { area: 'El Born', bestFor: 'Boutiques and tapas', text: 'Stylish streets with the Picasso Museum, cocktail bars and independent shops, close to the beach and the Ciutadella park.' },
      { area: 'Eixample', bestFor: 'Gaudí and good connections', text: 'Wide avenues lined with Modernista buildings, including Casa Batlló and La Pedrera. Many hotels and excellent metro links.' },
      { area: 'Gràcia', bestFor: 'A village feel', text: 'Small squares, local bars and independent shops, near Park Güell and a short metro ride from the centre.' },
      { area: 'Barceloneta', bestFor: 'The beach', text: 'The old fishermen\'s quarter by the sea, with seafood restaurants and the beach on your doorstep. Busy and noisy in summer.' },
    ],
    itinerary: [
      {
        title: 'Gaudí day',
        stops: [
          { text: 'Visit the Sagrada Família, which needs a timed ticket; morning light through the stained glass is best.', book: 'Sagrada Familia tickets' },
          { text: 'Walk along Passeig de Gràcia to see Casa Batlló and Casa Milà (La Pedrera).', book: 'Casa Batlló tickets' },
          { text: 'In the evening, have dinner and drinks in the squares of Gràcia.', book: 'Barcelona tapas tour' },
        ],
      },
      {
        title: 'Old town and the sea',
        stops: [
          { text: 'Explore the Gothic Quarter and the cathedral, then El Born and the Picasso Museum.', book: 'Picasso Museum Barcelona tickets' },
          { text: 'Visit La Boqueria market in the morning, before it gets busiest.' },
          { text: 'Walk to Barceloneta beach, then watch the sunset from the Bunkers del Carmel.' },
        ],
      },
      {
        title: 'Park Güell, then Montjuïc or Montserrat',
        stops: [
          { text: 'Visit Park Güell early (timed tickets).', book: 'Park Güell tickets' },
          { text: 'Take the cable car up Montjuïc for the castle, gardens and views; check the Magic Fountain showtimes for the evening.', book: 'Montjuïc cable car' },
          { text: 'Or take a day trip to the mountain monastery of Montserrat.', book: 'Montserrat tour from Barcelona' },
        ],
      },
    ],
    gettingAround: [
      'From the airport, the Aerobús reaches Plaça de Catalunya in about 35 minutes. Metro line L9 Sud (with an airport fare) and the R2 Nord train from Terminal 2 are alternatives.',
      'The metro covers the whole city; the Hola Barcelona travel card gives unlimited rides for several days.',
      'The old town is best explored on foot.',
    ],
    tips: [
      'Pickpockets are common on Las Ramblas, in the metro and on the beach; keep valuables in front of you.',
      'Book the Sagrada Família and Park Güell well ahead; they sell out.',
      'Locals eat late: lunch from about 2 pm and dinner from 9 pm.',
      'For a quieter beach than Barceloneta, walk north to Bogatell.',
    ],
  },

  london: {
    updated: '2026-12',
    overview: [
      'London packs royal palaces, world-class (and mostly free) museums, West End theatre, markets and leafy parks into a city where every neighbourhood feels different.',
      'Three days cover Westminster, the Tower and the South Bank, plus the museums or a day trip. The city is spread out, so group sights by area.',
    ],
    bestTime: {
      summary:
        'May to September brings the longest days and the parks at their best, though the weather is changeable all year. December is festive, with lights and Christmas markets.',
      seasons: [
        ['Spring (Mar–May)', 'Mild, with blossoming parks; showers are frequent.'],
        ['Summer (Jun–Aug)', 'The warmest and busiest season, with outdoor events. Notting Hill Carnival takes place over the late-August bank holiday weekend.'],
        ['Autumn (Sep–Nov)', 'Crisp days and the theatre season in full swing.'],
        ['Winter (Dec–Feb)', 'Cold and dark early, but festive in December and quiet in January.'],
      ],
    },
    stay: [
      { area: 'Covent Garden and the West End', bestFor: 'Theatre and the centre', text: 'Theatres, restaurants and Soho nightlife, walking distance from Trafalgar Square and the river.' },
      { area: 'South Bank', bestFor: 'River views', text: 'Along the Thames near the London Eye, the Southbank Centre and Tate Modern, with an easy walk to Westminster.' },
      { area: 'Kensington', bestFor: 'Museums and parks', text: 'Elegant streets near Hyde Park and the Natural History, Science and V&A museums.' },
      { area: "King's Cross", bestFor: 'Transport links', text: 'A revitalised district with the Eurostar and six Underground lines, canal-side restaurants and good hotels.' },
      { area: 'Shoreditch', bestFor: 'Nightlife and food', text: 'Street art, markets, cocktail bars and creative restaurants in East London.' },
    ],
    itinerary: [
      {
        title: 'Westminster and the West End',
        stops: [
          { text: 'Visit Westminster Abbey, then see the Houses of Parliament and Big Ben.', book: 'Westminster Abbey tickets' },
          { text: 'Walk through St James\'s Park to Buckingham Palace; check the Changing of the Guard schedule.', book: 'Changing of the Guard tour' },
          { text: 'Visit Trafalgar Square and the free National Gallery.' },
          { text: 'In the evening, see a West End show.', book: 'London theatre tickets' },
        ],
      },
      {
        title: 'The Tower and the South Bank',
        stops: [
          { text: 'See the Crown Jewels at the Tower of London, then walk over Tower Bridge.', book: 'Tower of London tickets' },
          { text: 'Graze your way through Borough Market for lunch.', book: 'Borough Market food tour' },
          { text: 'Follow the South Bank to Tate Modern (free) and the Globe Theatre.' },
          { text: 'Ride the London Eye at sunset.', book: 'London Eye tickets' },
        ],
      },
      {
        title: 'Museums, or a day out',
        stops: [
          { text: 'Visit the British Museum (free), or the Natural History Museum and the V&A in Kensington, then walk through Hyde Park.' },
          { text: 'Or go behind the scenes at the Warner Bros. Studio Tour, The Making of Harry Potter; book weeks ahead.', book: 'Warner Bros Studio Tour London' },
          { text: 'Or take a day trip to Windsor Castle, Stonehenge and Bath.', book: 'Stonehenge Windsor Bath day trip' },
        ],
      },
    ],
    gettingAround: [
      'From Heathrow, the Heathrow Express reaches Paddington in about 15 minutes; the Elizabeth line is cheaper and goes straight to central London. From Gatwick, the Gatwick Express runs to Victoria in about 30 minutes.',
      'Tap a contactless bank card or phone on the Underground, buses and trains; daily fares are capped automatically.',
      'Buses are a cheap way to sightsee, and walking between central sights is often faster than the Tube.',
    ],
    tips: [
      'Many of the biggest museums are free; donations are welcome.',
      'Stand on the right on Underground escalators.',
      'A 10–12.5% service charge is often added to restaurant bills already.',
      'Pack a light rain jacket whatever the season.',
    ],
  },

  madrid: {
    updated: '2026-12',
    overview: [
      "Madrid is Spain's sunny, sociable capital: three of Europe's great art museums within a short walk, a grand royal palace, leafy parks, and tapas bars that are still full at midnight.",
      'Three days cover the centre, the art museums and a day trip to Toledo or Segovia.',
    ],
    bestTime: {
      summary:
        'April to June and September to October are ideal: warm, sunny days and lively terraces. Summer is very hot, and winters are cold but bright.',
      seasons: [
        ['Spring (Apr–Jun)', 'Pleasant and sunny. The San Isidro festival in mid-May brings concerts and traditional dress.'],
        ['Summer (Jul–Aug)', 'Very hot, often above 35 °C; many locals leave in August and some shops close.'],
        ['Autumn (Sep–Oct)', 'Warm, with the cultural season starting again; a great time for terraces.'],
        ['Winter (Nov–Mar)', 'Cold, especially at night, but often clear and sunny, with festive lights in December.'],
      ],
    },
    stay: [
      { area: 'Sol and Centro', bestFor: 'First-time visitors', text: 'The very centre, around Puerta del Sol and Plaza Mayor. Everything is walkable, but it is busy day and night.' },
      { area: 'Barrio de las Letras', bestFor: 'Art lovers', text: 'The literary quarter of Cervantes, with tapas bars along Calle Huertas, next to the Prado and the Retiro.' },
      { area: 'Malasaña', bestFor: 'Nightlife', text: 'Indie bars, vintage shops and brunch cafés in a youthful, buzzing area.' },
      { area: 'Salamanca', bestFor: 'Upscale and quiet', text: 'Elegant avenues, designer shopping and fine dining, beside the Retiro park.' },
      { area: 'La Latina', bestFor: 'Tapas', text: 'The old quarter of Calle Cava Baja tapas bars and the Sunday El Rastro flea market.' },
    ],
    itinerary: [
      {
        title: 'Royal Madrid',
        stops: [
          { text: 'Start at Puerta del Sol and Plaza Mayor, then snack at the Mercado de San Miguel.' },
          { text: 'Visit the Royal Palace, one of the largest in Europe, and the Almudena Cathedral.', book: 'Royal Palace Madrid tickets' },
          { text: 'Watch the sunset at the Temple of Debod, an Egyptian temple, then go for tapas in La Latina.', book: 'Madrid tapas tour' },
        ],
      },
      {
        title: 'Art and the Retiro',
        stops: [
          { text: 'See Velázquez, Goya and Bosch at the Prado Museum.', book: 'Prado Museum tickets' },
          { text: 'Relax in the Retiro park: the Crystal Palace and a rowing boat on the lake.' },
          { text: "In the afternoon, see Picasso's Guernica at the Reina Sofía.", book: 'Reina Sofia Museum tickets' },
          { text: 'In the evening, catch a flamenco show.', book: 'Flamenco show Madrid' },
        ],
      },
      {
        title: 'Day trip to Toledo or Segovia',
        stops: [
          { text: 'Visit Toledo, the "city of three cultures", about half an hour away by high-speed train.', book: 'Toledo day trip from Madrid' },
          { text: "Or go to Segovia, for its Roman aqueduct and fairy-tale Alcázar.", book: 'Segovia day trip from Madrid' },
          { text: 'Back in Madrid, football fans can tour the Santiago Bernabéu stadium.', book: 'Bernabeu stadium tour' },
        ],
      },
    ],
    gettingAround: [
      'From the airport, metro line 8 reaches Nuevos Ministerios in about 15 minutes (an airport supplement applies). The Airport Express bus runs to Atocha around the clock, and Cercanías trains run from Terminal 4.',
      'The metro is extensive and easy to use; the centre is compact and walkable.',
    ],
    tips: [
      'Madrid eats late: lunch from about 2 pm and dinner from 9 pm.',
      'The Prado is free during its last opening hours on most days; expect a queue.',
      'At lunchtime, look for a "menú del día", a set menu with good value.',
      'Go to El Rastro on Sunday morning, before it gets crowded.',
    ],
  },

  amsterdam: {
    updated: '2026-12',
    overview: [
      'Amsterdam is a city of canals, gabled houses and bicycles, with world-class art at the Rijksmuseum and the Van Gogh Museum, cosy "brown cafés" and markets in every neighbourhood.',
      'Three days cover the canals, the museums and a trip to the windmills or, in spring, the tulip fields. Book museum time slots ahead.',
    ],
    bestTime: {
      summary:
        "April to May is magical, with tulips in bloom and King's Day celebrations on 27 April. June to August has long days but the biggest crowds; September is a good, calmer alternative.",
      seasons: [
        ['Spring (Mar–May)', "Tulip season: the Keukenhof gardens open from about mid-March to mid-May. On King's Day (27 April) the whole city turns orange."],
        ['Summer (Jun–Aug)', 'Long, mild days and canal-side terraces, with the most visitors and the highest prices.'],
        ['Autumn (Sep–Nov)', 'Quieter streets and lower prices, but more rain.'],
        ['Winter (Dec–Feb)', 'Cold and dark early, brightened by the Amsterdam Light Festival along the canals.'],
      ],
    },
    stay: [
      { area: 'Canal Ring', bestFor: 'Classic Amsterdam', text: 'Seventeenth-century canal houses in the UNESCO-listed ring: the postcard setting, central and pricey.' },
      { area: 'Jordaan', bestFor: 'Charm', text: 'Narrow streets, little canals, independent shops and cafés, next to the Anne Frank House.' },
      { area: 'De Pijp', bestFor: 'Food and a local vibe', text: 'Around the Albert Cuyp market: restaurants from all over the world, lively bars, and an easy walk to the museums.' },
      { area: 'Museum Quarter', bestFor: 'Art and parks', text: 'An elegant area beside the Rijksmuseum, the Van Gogh Museum and the Vondelpark.' },
      { area: 'Amsterdam Noord', bestFor: 'Creative and good value', text: 'Across the IJ river, with converted warehouses, food halls and the A\'DAM Lookout. Free ferries run to Central Station.' },
    ],
    itinerary: [
      {
        title: 'Canals and the Jordaan',
        stops: [
          { text: 'Visit the Anne Frank House. Tickets are only sold on its official website and sell out weeks ahead.' },
          { text: 'Wander the Jordaan and the "Nine Streets" of small shops between the canals.' },
          { text: 'Take a canal cruise, the best way to see the city.', book: 'Amsterdam canal cruise' },
          { text: 'End the evening in a traditional brown café.' },
        ],
      },
      {
        title: 'Museums and De Pijp',
        stops: [
          { text: "See Rembrandt's Night Watch at the Rijksmuseum.", book: 'Rijksmuseum tickets' },
          { text: 'Visit the Van Gogh Museum; time slots are required.', book: 'Van Gogh Museum tickets' },
          { text: 'Walk through the Vondelpark, then visit the Albert Cuyp market and have dinner in De Pijp.', book: 'Amsterdam food tour' },
        ],
      },
      {
        title: 'Windmills or tulips',
        stops: [
          { text: 'See the windmills of Zaanse Schans and the fishing villages of Volendam and Marken.', book: 'Zaanse Schans Volendam tour' },
          { text: 'Or, in spring, visit the Keukenhof gardens and the tulip fields.', book: 'Keukenhof tickets' },
          { text: "In the evening, take the free ferry to Noord for views from the A'DAM Lookout.", book: "A'DAM Lookout tickets" },
        ],
      },
    ],
    gettingAround: [
      'Trains from Schiphol airport reach Amsterdam Centraal in about 15–20 minutes, several times an hour.',
      'Tap a contactless bank card or phone to ride trains, trams and the metro.',
      'The centre is compact: walk, take trams, or rent a bike if you are comfortable in busy bike traffic.',
    ],
    tips: [
      "Don't walk in the red bike lanes; cyclists have right of way and they are fast.",
      'Book time slots for the big museums, and the Anne Frank House as early as possible.',
      'Some shops and cafés only accept cards.',
      'The ferries across the IJ to Noord are free.',
    ],
  },
};

export const cityGuideFor = (cityId: string): CityGuide | undefined => CITY_GUIDES[cityId];
