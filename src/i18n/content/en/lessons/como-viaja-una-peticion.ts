import type { LessonTranslation } from '../../../contentTypes'

/**
 * English translation of `src/data/lessonsV2/como-viaja-una-peticion.ts` (sample lesson).
 * Only text lives here; diagrams, simulator and mission logic come from the Spanish original.
 * Anything missing or out of sync (new step, different number of paragraphs) falls back to Spanish.
 */
const translation: LessonTranslation = {
  title: 'How a request travels',
  summary:
    'Everything that happens from the moment you tap a button until you see the answer: DNS, an encrypted connection (TLS/HTTPS), the API server, the database and the cache. Why each hop exists and what it costs.',
  youWillLearn: [
    'What a network hop is and why each one adds latency',
    'What DNS (the internet’s address book) solves and why it keeps answers for a while (TTL)',
    'How many round trips it takes to open a secure connection (TLS/HTTPS) and why it is reused',
    'Why the client talks to an API server and never directly to the database',
    'How an in-memory cache (Redis) avoids repeating the same expensive read, and when NOT to use one',
  ],
  mission: {
    title: 'Mini-mission: Save the Database',
    goalText:
      'At 1,100 QPS (requests per second), bring p95 latency (the time that 95% of requests stay under; you’ll see it in depth in the next lesson) below 85 ms and database CPU to 35% or less, with 0% errors.',
    hint: 'More API servers won’t help: the bottleneck is the database, which keeps repeating the same read. Open the What-If Simulator and turn on the Redis cache.',
  },
  nodes: {
    client: { label: 'Client' },
    dns: { label: 'DNS' },
    api: { label: 'API Server' },
    db: { label: 'Database' },
    cache: { label: 'Redis Cache' },
  },
  steps: {
    'req-1': {
      shortTitle: 'The start',
      title: 'Everything starts with a request from a client',
      paragraphs: [
        'It’s lunchtime. You open your university’s food app, tap “See menu”… and 8 seconds go by before you see anything. Where did the time go? To find out, you have to follow that request’s trip. Your phone is the client: the program asking for something. A client can also be a browser, a terminal (CLI), a sensor or even another server that queries your system automatically.',
        'To bring back the menu, the request makes several hops: each hop is a trip across the network to another machine (asking for an address, reaching the server, querying the data) and back. None of them is free: each one adds milliseconds of waiting. It’s like a registered letter: every office it passes through adds time.',
        'That total time, from when the request leaves until the response comes back, is called latency. Designing systems is, to a large extent, deciding which hops are needed and which ones we can avoid.',
      ],
      why: 'Google measured it in 2009 (Jake Brutlag, “Speed Matters”): when its search results were delayed by 100 to 400 milliseconds, each user ran between 0.2% and 0.6% fewer searches, and those who got the longest delay kept searching less for weeks after it was removed. People notice waiting even if they can’t name it; that is why every hop of a request matters.',
      callout: {
        title: 'This course',
        text: 'Designing systems means deciding which pieces an app needs, how they talk to each other and what to do when a lot of people show up or something fails. By the end you’ll be able to sketch a design like that and defend every decision. In every lesson you can open the What-If Simulator (“what happens if…?”: you change the traffic or switch pieces on and watch the effect) and finish with a mini-mission that tests what you learned. In Level 1 you learn how a request travels and how it talks; in Level 2, how it grows; in Level 3, how it survives in production; in Level 4, you put it all together in real cases.',
      },
      hudPills: [
        { label: 'Current step', value: 'Origin · Client' },
        { label: 'Hops ahead', value: 'DNS → API → data' },
      ],
      diagramNote: 'Click Client or any block to inspect its role',
      nodes: {
        client: {
          sublabel: 'Web / App / Service',
          inspector: {
            role: 'Builds an HTTP request to api.comida.com when you tap the button.',
            analogy: 'You choosing which dish to order from your table.',
          },
        },
        dns: { sublabel: 'IP address book' },
        api: { sublabel: 'Business logic' },
        db: { sublabel: 'Source of truth' },
      },
    },
    'req-2': {
      shortTitle: 'DNS',
      title: 'DNS: the internet’s phone book',
      paragraphs: [
        'People remember names like “api.comida.com”, but the network only knows how to deliver packets to numeric addresses (IPs such as 34.120.18.9). DNS (Domain Name System) is the service that translates the name into the IP.',
        'Your device asks a DNS server (usually your internet provider’s) and gets the IP back. That costs one round trip across the network, so the answer is kept for a while to avoid asking again on the next click.',
        'How long it is kept is decided by the domain owner through the TTL (Time To Live): for example, 300 seconds. Once that time passes, the stored copy expires and the device asks again.',
      ],
      why: 'Before DNS, every computer on the network used a file (HOSTS.TXT) with all the names and addresses, maintained by hand in a single place and copied by everyone. With thousands of machines it no longer scaled. DNS (RFC 1034 and 1035, 1987) spreads that address book across many servers and allows answers to be kept for a while.',
      commonMistake:
        'Changing a server’s IP and expecting everyone to see it instantly. Until the TTL expires, many clients keep going to the old IP. Before a migration, the TTL is lowered days in advance.',
      whatChanged: ['DNS lookup: translates api.comida.com → 34.120.18.9'],
      hudPills: [
        { label: 'First time', value: '1 round trip to the DNS server' },
        { label: 'Following clicks', value: 'IP already stored (≈ 0)' },
        { label: 'Example TTL', value: '300 s' },
      ],
      diagramNote: '1. Client asks → 2. DNS replies with the exact IP and its TTL',
      nodes: {
        client: {
          sublabel: 'Browser / App',
          inspector: { role: 'Asks the DNS server which IP belongs to api.comida.com.' },
        },
        dns: {
          inspector: {
            role: 'Returns the server’s public IP and its time to live (TTL).',
            analogy: 'Looking up a restaurant’s phone number in your contacts.',
          },
        },
        api: { sublabel: 'Business logic' },
        db: { sublabel: 'Source of truth' },
      },
      edges: { 'e-c-dns': { label: 'IP?' } },
    },
    'req-3': {
      shortTitle: 'TLS and HTTPS',
      title: 'A secure connection: TLS and HTTPS, and what they cost',
      paragraphs: [
        'With the IP in hand, the client opens a connection to the server. If it traveled as plain text, anyone on the same public Wi-Fi could read passwords or card numbers. That is why it is encrypted with TLS (Transport Layer Security): an initial agreement in which both sides settle on secret keys and the server proves who it is.',
        'HTTPS is simply HTTP (the language of web requests: GET /menu, 200 responses…) traveling inside that TLS tunnel. That is what the browser’s padlock means.',
        'Let’s do the math. Opening the connection costs 1 round trip; the TLS 1.3 handshake costs 1 more (TLS 1.2 needed 2), and only then does the request go out. If the server is on another continent, each round trip is around 150 ms: about 450 ms before you see the first byte of the menu.',
      ],
      why: 'TLS 1.3 (RFC 8446, 2018; now updated as RFC 9846, 2026) cut the handshake from two round trips to one precisely because that cost was paid on every new connection. The ~150 ms figure for California → Netherlands → California comes from Jeff Dean and Peter Norvig’s latency table (~2012 version).',
      commonMistake:
        'Creating a new connection (or HTTP client) for every request. You pay the full handshake over and over. The right approach is to reuse open connections: HTTP/2 even sends many requests over the same one.',
      whatChanged: ['Encrypted tunnel (TLS) and HTTPS request to the API Server'],
      hudPills: [
        { label: 'Security', value: 'TLS 1.3 encrypted' },
        { label: 'New connection', value: '3 round trips to the 1st byte' },
        { label: 'Reused connection', value: '1 round trip' },
      ],
      nodes: {
        dns: { sublabel: 'IP stored' },
        api: {
          inspector: {
            role: 'Presents its certificate, agrees on keys with the client and decrypts the request.',
            analogy: 'Showing your ID at the door and agreeing on a secret password before talking.',
            samplePayload: 'ClientHello → ServerHello + certificate → GET /api/menu',
          },
        },
        db: { sublabel: 'Source of truth' },
      },
    },
    'req-4': {
      shortTitle: 'API Server',
      title: 'The API Server: the counter that serves and decides',
      paragraphs: [
        'The API Server receives “GET /menu”, checks who you are and whether you are allowed, applies the business rules (for example, hiding sold-out dishes) and decides which data it needs to build the JSON response.',
        'Why not let the app talk directly to the database? Because the app lives on anyone’s phone: if it held the database password, anyone could extract it and read or delete everything. The API server is the only one that talks to the data, and it exposes only what is allowed.',
      ],
      why: 'Separating “who asks” from “who stores” lets you change the database, fix a rule or block abuse in a single place, without shipping a new version of the app to every phone.',
      commonMistake:
        'Checking permissions only in the app or the web page (“the button is hidden”). Anyone calling the API from another program skips that screen. Every security rule is enforced on the server.',
      hudPills: [
        { label: 'Route', value: 'GET /api/menu' },
        { label: 'Does', value: 'Permissions + rules + JSON' },
      ],
      diagramNote: 'The client only sees the API; the database stays hidden behind it',
      nodes: {
        client: { sublabel: 'Only sees the API' },
        api: {
          sublabel: 'Permissions and rules',
          inspector: {
            role: 'Checks identity and permissions, applies business rules and builds the response.',
            analogy: 'The waiter: takes your order, checks it exists and goes to the kitchen for you; you never walk into the kitchen.',
            samplePayload: 'GET /api/menu → 200 OK [{ "dish": "Tacos", "price": 45 }]',
          },
        },
        db: { sublabel: 'Hidden from the client' },
      },
    },
    'req-5': {
      shortTitle: 'Database',
      title: 'The database: the source of truth… and the first bottleneck',
      paragraphs: [
        'The API server almost never keeps permanent data in its own memory: if it restarted, it would lose it. It asks the database, which stores the data on disk and survives restarts (for example, SELECT nombre, precio FROM platos WHERE activo = true).',
        'With 10 users everything runs perfectly. But at lunchtime 2,000 people open and reload the SAME menu nonstop: about 1,100 requests per second, and the database repeats the same work over and over. It fills up with waiting requests and everything slows down.',
        'Going to disk is expensive. According to Dean and Norvig’s latency table (~2012 version), reading from main memory takes about 100 nanoseconds and a seek on a spinning disk about 10 milliseconds: 100,000 times longer! SSDs shrink that gap a lot, but memory is still faster.',
      ],
      why: 'Edgar F. Codd (IBM) opened his 1970 paper on the relational model by asking that users of large data banks should not need to know how the data is organized inside the machine. Moving data into its own system, shared by many programs, created the source of truth. That same role makes it the place where everyone meets and, therefore, the first piece to saturate.',
      callout: {
        title: 'Watch out!',
        text: 'The database is usually the most expensive and hardest piece to multiply, because it holds the state. Adding more API servers doesn’t relieve it: they all keep asking it the same thing.',
      },
      whatChanged: ['SQL query from the API to the database', '2,000 identical reads per minute at peak time'],
      hudPills: [
        { label: 'Repeated reads', value: '100% go to the DB' },
        { label: 'Risk', value: 'DB maxed out at peaks' },
        { label: 'RAM vs. disk', value: '~100 ns vs. ~10 ms' },
      ],
      diagramNote: 'Open the What-If Simulator: at 1,100 QPS with no cache, database CPU hits 100%',
      nodes: {
        client: { sublabel: 'Receives JSON' },
        api: { sublabel: 'Orchestrates the query' },
        db: {
          sublabel: 'Disk · SQL',
          badge: 'SQL DISK',
          inspector: {
            role: 'Stores data permanently and runs queries by reading pages from disk.',
            analogy: 'The restaurant’s storeroom: it has everything, but fetching each ingredient takes time.',
          },
        },
      },
      edges: { 'e-db-api': { label: 'SQL rows' } },
    },
    'req-6': {
      shortTitle: 'With Cache',
      title: 'The shortcut: an in-memory cache (Redis)',
      paragraphs: [
        'A cache is a temporary copy of frequently requested data, kept somewhere faster. Redis is a key–value store that lives in RAM and is widely used as a cache.',
        'The rule is simple: the API server asks Redis first. If the menu is there (a “hit”), it answers without touching the database. If it isn’t (a “miss”), it reads it from the database and leaves a copy in Redis with a TTL, for example 60 seconds.',
        'If 9 out of 10 reads are hits, the database receives only 1 out of 10. And a Redis read mostly costs one trip inside the same data center: about 0.5 ms according to Dean and Norvig. Turn the cache on and off in the What-If Simulator and watch the database CPU drop.',
      ],
      why: 'Brad Fitzpatrick created memcached in 2003 for LiveJournal with an explicit goal: to relieve database load in dynamic web applications (memcached.org). Redis, created by Salvatore Sanfilippo in 2009, followed the same idea of keeping in RAM what gets requested again and again. Both were born because the database kept repeating the same work for thousands of users.',
      whenNotToUse:
        'It is pointless for data almost nobody reads again (each user sees something different just once) and dangerous for data that must be exact at every instant, such as an account balance or stock at checkout time: a stale copy there causes real errors.',
      commonMistake:
        'Caching with no TTL and no way to invalidate. You change a dish’s price in the database and users keep seeing the old price for hours. Every copy needs an expiration date or a rule to delete it.',
      whatChanged: ['In-memory Redis cache: checked first', 'Repeated reads on the database'],
      hudPills: [
        { label: 'Hit', value: 'Answers from RAM' },
        { label: 'Miss', value: 'Reads DB and stores a copy' },
        { label: 'Example TTL', value: '60 s' },
      ],
      diagramNote: 'Most reads bounce off Redis; the database only handles the misses',
      nodes: {
        client: { sublabel: 'Fast response' },
        api: { sublabel: 'Checks cache 1st' },
        cache: {
          badge: 'RAM HIT',
          inspector: {
            role: 'Returns the ready-made menu from RAM without touching the database.',
            analogy: 'The daily menu written on the board: nobody goes to the storeroom to ask what’s available.',
          },
        },
        db: { sublabel: 'Misses only' },
      },
      edges: {
        'e-api-cache': { label: 'Exists?' },
        'e-api-db': { label: 'Only on miss' },
      },
    },
    'req-7': {
      shortTitle: 'Summary',
      title: 'The full map of a request',
      paragraphs: [
        'Client → DNS → TLS connection → API Server → cache → database (only when needed). Every hop exists for a reason and every one charges its time.',
        'When you design a system or review AI-generated code, ask yourself: how many hops does this request make? Does it open new connections for no reason? Does it go to disk to read something that hasn’t changed?',
      ],
      recapTable: {
        headers: ['Hop', 'What does it do?', 'Why does it exist?', 'Cost (order of magnitude)'],
        rows: [
          ['DNS', 'Translates the name into an IP', 'Nobody remembers IPs, and IPs change', '1 round trip the first time; almost 0 while the TTL lasts'],
          ['TLS / HTTPS', 'Encrypts and verifies the server', 'Keep eavesdroppers off the network', '+1 round trip with TLS 1.3 (RFC 8446, 2018) per new connection'],
          ['API Server', 'Permissions, rules and response', 'Never expose the database', 'Depends on your code'],
          ['Cache (Redis)', 'RAM copy of the most requested data', 'Don’t repeat expensive reads', '~0.5 ms of network inside the data center (Dean/Norvig, ~2012)'],
          ['Database', 'Stores the truth permanently', 'So nothing is lost on restart', 'From < 1 ms (in RAM) to tens of ms (disk: seek ~10 ms)'],
        ],
      },
      callout: {
        title: 'What comes next',
        text: 'Now you can follow a request hop by hop and find where those 8 seconds go. What’s missing is measuring it properly: when 2,000 people open the app at once, how long does the typical person wait? And the one who has it worst? How many requests per second can the server take before everything jams?',
      },
      hudPills: [
        { label: 'Golden rule', value: 'Fewer hops = less latency' },
        { label: 'Next lesson', value: 'Measuring latency properly' },
      ],
      nodes: {
        dns: { sublabel: 'Name → IP' },
        api: { sublabel: 'HTTPS · rules' },
        cache: { sublabel: 'Fast RAM' },
        db: { sublabel: 'Source of truth' },
      },
    },
  },
  references: [
    { note: 'How DNS translates names into IPs and how long each answer lives (TTL).' },
    { note: 'TLS 1.3 as cited in the lesson; replaced by RFC 9846.' },
    { note: 'Current version of TLS 1.3 (July 2026), replacing RFC 8446.' },
    { note: 'The TLS handshake drops from two round trips (TLS 1.2) to one (TLS 1.3).' },
    { note: 'Orders of magnitude: RAM ~100 ns, same data center ~0.5 ms, intercontinental ~150 ms.' },
  ],
}

export default translation
