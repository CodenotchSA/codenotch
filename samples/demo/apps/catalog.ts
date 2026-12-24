import type { ComponentType } from 'react';
import type { ConnectorParameter } from '../processes/missing-connectors.process';
import { AccessRights } from './pages/AccessRights';
import { AgentTools } from './pages/AgentTools';
import { Answers } from './pages/Answers';
import { ApiDescription } from './pages/ApiDescription';
import { BulkWrites } from './pages/BulkWrites';
import { Calls } from './pages/Calls';
import { Changes } from './pages/Changes';
import { Chat } from './pages/Chat';
import { Concurrency } from './pages/Concurrency';
import { CrashRecovery } from './pages/CrashRecovery';
import { Credits } from './pages/Credits';
import { CustomFields } from './pages/CustomFields';
import { DecisionModels } from './pages/DecisionModels';
import { Documents } from './pages/Documents';
import { DurableWait } from './pages/DurableWait';
import { Emails } from './pages/Emails';
import { Ephemeral } from './pages/Ephemeral';
import { ExportImport } from './pages/ExportImport';
import { ExternalDatabase } from './pages/ExternalDatabase';
import { FileTransfer } from './pages/FileTransfer';
import { GitRepositories } from './pages/GitRepositories';
import { HttpApis } from './pages/HttpApis';
import { InstallProcess } from './pages/InstallProcess';
import { InstallableApp } from './pages/InstallableApp';
import { LanguageModels } from './pages/LanguageModels';
import { LiveStream } from './pages/LiveStream';
import { Meters } from './pages/Meters';
import { Notifications } from './pages/Notifications';
import { NpmPackages } from './pages/NpmPackages';
import { OData } from './pages/OData';
import { ObjectStorage } from './pages/ObjectStorage';
import { Parallel } from './pages/Parallel';
import { Parameters } from './pages/Parameters';
import { Payments } from './pages/Payments';
import { Pdfs } from './pages/Pdfs';
import { PeopleChat } from './pages/PeopleChat';
import { Programs } from './pages/Programs';
import { Questions } from './pages/Questions';
import { Race } from './pages/Race';
import { RateLimit } from './pages/RateLimit';
import { Relations } from './pages/Relations';
import { Rooms } from './pages/Rooms';
import { Routes } from './pages/Routes';
import { Schedule } from './pages/Schedule';
import { SearchByWords } from './pages/SearchByWords';
import { Signals } from './pages/Signals';
import { SigningKeys } from './pages/SigningKeys';
import { Subscriptions } from './pages/Subscriptions';
import { Team } from './pages/Team';
import { TextMessages } from './pages/TextMessages';
import { Totals } from './pages/Totals';
import { Transactions } from './pages/Transactions';
import { Translations } from './pages/Translations';
import { TypedQuery } from './pages/TypedQuery';
import { Undo } from './pages/Undo';
import { Uploads } from './pages/Uploads';
import { Versions } from './pages/Versions';
import { VideoCalls } from './pages/VideoCalls';
import { Webhooks } from './pages/Webhooks';
import { WebSearch } from './pages/WebSearch';
import { Whiteboard } from './pages/Whiteboard';
import { WhoMayStart } from './pages/WhoMayStart';

export interface Feature {
    /** The address of the page, after '#/' */
    path: string;
    title: string;
    /** One line: what the feature does for a developer */
    text: string;
    /** What else the search finds it by: the API it shows, and the words of the need it meets */
    tags: string[];
    /** The process whose runs the page links to, when one is behind it */
    process?: string;
    /** The connector parameter of the project the page needs bound */
    connector?: ConnectorParameter;
    /** The files the page shows, the first one open */
    files: string[];
    /** The page takes more of the width of the window */
    wide?: boolean;
    /** What there is to try */
    Demo: ComponentType;
}

export interface Chapter {
    title: string;
    features: Feature[];
}

/** Every feature of the app, in reading order. A new one is added here. */
export const CHAPTERS: Chapter[] = [
    {
        title: 'Processes',
        features: [
            {
                path: 'durable-wait',
                title: 'Durable waits',
                text: 'A process waits three seconds, or three months, and a restart does not lose it.',
                tags: ['ctx.wait', 'ctx.waitUntil', 'timer', 'delay', 'sleep', 'pause', 'ctx.params', 'parameter'],
                process: 'Hello',
                files: ['processes/hello.process.ts'],
                Demo: DurableWait,
            },
            {
                path: 'signals',
                title: 'Signals',
                text: 'A process tells that something happened, and others start from it.',
                tags: ['ctx.sendSignal', 'signal trigger', 'event', 'publish', 'subscribe', 'broadcast', 'retry'],
                process: 'ContactFollowUp',
                files: ['processes/contact-follow-up.process.ts', 'processes/create-contact.process.ts', 'tables/contacts.ts'],
                Demo: Signals,
            },
            {
                path: 'race',
                title: 'Whichever comes first',
                text: 'A process waits for an answer and for a delay at once, and goes on with the first that comes.',
                tags: ['ctx.race', 'ctx.waitSignal', 'timeout', 'deadline', 'expiry', 'approval', 'confirmation'],
                process: 'HoldSeat',
                files: ['processes/hold-seat.process.ts', 'processes/confirm-seat.process.ts'],
                Demo: Race,
            },
            {
                path: 'parallel',
                title: 'Work in parallel',
                text: 'A list is worked through a few items at a time, each with a time limit.',
                tags: ['ctx.map', 'ctx.withTimeout', 'TimeoutError', 'concurrency', 'batch', 'loop', 'limit', 'deadline'],
                process: 'PrepareOrders',
                files: ['processes/prepare-orders.process.ts'],
                Demo: Parallel,
            },
            {
                path: 'calls',
                title: 'Calls between processes',
                text: 'A process starts others, and waits for their results.',
                tags: ['ctx.call', 'child process', 'subprocess', 'orchestration', 'Promise.all', 'exported', 'other project'],
                process: 'BestPrice',
                files: ['processes/best-price.process.ts', 'processes/ask-supplier.process.ts'],
                Demo: Calls,
            },
            {
                path: 'npm-packages',
                title: 'npm packages',
                text: 'A process hands work to Node.js, with any package of npm.',
                tags: ['ctx.activity', 'activity', 'library', 'dependency', 'QR code', 'retry', 'timeout'],
                process: 'DrawQrCode',
                files: ['processes/draw-qr-code.process.ts', 'activities/qr-code.activity.ts'],
                Demo: NpmPackages,
            },
            {
                path: 'schedule',
                title: 'Schedules',
                text: 'A process starts by itself, every hour or on a cron expression.',
                tags: ['timer trigger', 'recurring', 'daily', 'periodic', 'job', 'time zone', 'missed'],
                process: 'HourlyDigest',
                files: ['processes/hourly-digest.process.ts'],
                Demo: Schedule,
            },
            {
                path: 'install',
                title: 'Code that runs at install',
                text: 'A process prepares what the project needs, once, when it is installed.',
                tags: ['install trigger', 'seed', 'initial data', 'setup', 'deploy'],
                process: 'SeedAnnouncements',
                files: ['processes/seed-announcements.process.ts', 'tables/announcements.ts'],
                Demo: InstallProcess,
            },
        ],
    },
    {
        title: 'Reliability',
        features: [
            {
                path: 'crash-recovery',
                title: 'Crash recovery',
                text: 'Stop the host in the middle of a run: it goes on from the step it reached.',
                tags: ['restart', 'resume', 'durable', 'journal', 'replay', 'history', 'long-running', 'ctx.respond'],
                process: 'CrashRecovery',
                files: ['processes/crash-recovery.process.ts', 'tables/progress.ts'],
                Demo: CrashRecovery,
            },
            {
                path: 'undo',
                title: 'Undo after a failure',
                text: 'A run that fails takes back what it had already done.',
                tags: ['undoOnFailure', 'ctx.onCompensate', 'compensation', 'saga', 'rollback', 'transaction', 'ProcessError', 'error', 'refund'],
                process: 'BookTrip',
                files: ['processes/book-trip.process.ts', 'tables/trip-lines.ts'],
                Demo: Undo,
            },
            {
                path: 'one-at-a-time',
                title: 'One at a time',
                text: 'Runs that need the same thing take turns.',
                tags: ['concurrency', 'onConflict', 'queue', 'lock', 'mutex', 'semaphore', 'limit'],
                process: 'PrintLabel',
                files: ['processes/print-label.process.ts'],
                Demo: Concurrency,
            },
            {
                path: 'versions',
                title: 'New versions',
                text: 'You deploy while runs are waiting, and choose what they do with the new code.',
                tags: ['versioning', 'pinned', 'try-upgrade', 'ctx.patched', 'deploy', 'upgrade', 'running instances'],
                process: 'TakesNewCode',
                files: ['processes/versions.process.ts'],
                Demo: Versions,
            },
            {
                path: 'ephemeral',
                title: 'Runs without a history',
                text: 'A read answers faster when nothing is kept of its run.',
                tags: ['kind', 'performance', 'speed', 'latency', 'journal', 'count', 'aggregate'],
                process: 'CountContactsDurable',
                files: ['processes/count-contacts.process.ts'],
                Demo: Ephemeral,
            },
        ],
    },
    {
        title: 'Data',
        features: [
            {
                path: 'typed-query',
                title: 'Typed queries',
                text: 'Filters and columns are checked by TypeScript, from the declaration of the table.',
                tags: ['ctx.table', 'filter', 'select', 'search', 'SQL', 'database', 'ORM', 'defineEntity'],
                process: 'SearchContacts',
                files: ['processes/search-contacts.process.ts', 'tables/contacts.ts'],
                Demo: TypedQuery,
            },
            {
                path: 'relations',
                title: 'Relations',
                text: 'One query reads the orders, the lines of each and the product of each line.',
                tags: ['hasMany', 'belongsTo', 'join', 'foreign key', 'nested', 'parent', 'children', 'tempId', 'cascade', 'model'],
                process: 'ReadOrders',
                files: ['processes/read-orders.process.ts', 'processes/add-order.process.ts', 'tables/orders.ts', 'tables/products.ts'],
                Demo: Relations,
            },
            {
                path: 'totals',
                title: 'Totals',
                text: 'The database counts and adds up, group by group.',
                tags: ['aggregate', 'Sum', 'Count', 'group by', 'having', 'average', 'report', 'statistics', 'analytics'],
                process: 'SalesByCategory',
                files: ['processes/sales.process.ts', 'tables/orders.ts'],
                Demo: Totals,
            },
            {
                path: 'transactions',
                title: 'Transactions',
                text: 'Several rows are written together, or none of them.',
                tags: ['ctx.data.exec', 'atomic', 'commit', 'all or nothing', 'transfer', 'ledger', 'consistency', 'insert', '404'],
                process: 'Transfer',
                files: ['processes/transfer.process.ts', 'tables/accounts.ts'],
                Demo: Transactions,
            },
            {
                path: 'bulk-writes',
                title: 'Bulk writes and undo',
                text: 'One write changes every row a query finds, and can be taken back.',
                tags: ['ctx.data.query', 'mass update', 'batch', 'maxAffected', 'ctx.data.rollback', 'rollback', 'inc', 'increment', 'journal'],
                process: 'RaisePrices',
                files: ['processes/raise-prices.process.ts', 'tables/products.ts'],
                Demo: BulkWrites,
            },
            {
                path: 'custom-fields',
                title: 'Fields added by users',
                text: 'A table takes new columns while the app runs, and its rows are read, filtered and sorted by them. A column is removed with its values, and put back.',
                tags: ['extensible', 'addColumn', 'columns', 'dropColumn', 'custom', 'custom fields', 'dynamic columns', 'user-defined', 'CRM', 'no deployment'],
                process: 'AddField',
                files: ['processes/shop-fields.process.ts', 'tables/regulars.ts'],
                Demo: CustomFields,
            },
            {
                path: 'documents',
                title: 'Documents',
                text: 'JSON documents are kept by id, and checked against the shape you declare.',
                tags: ['ctx.doc', 'defineDocument', 'JSON', 'document store', 'schema', 'patch', 'JSON Patch', 'nested', 'NoSQL', 'validation'],
                process: 'SaveNote',
                files: ['processes/save-note.process.ts', 'documents/notes.ts'],
                Demo: Documents,
            },
            {
                path: 'changes',
                title: 'Reactions to a change',
                text: 'A row that changes starts a process, and refreshes the pages that show it.',
                tags: ['table trigger', 'signals', 'cn.subscribe', 'waitChange', 'watch', 'event', 'real time', 'live', 'stock'],
                process: 'Restock',
                files: ['processes/restock.process.ts', 'apps/pages/Changes.tsx', 'processes/buy-product.process.ts', 'tables/products.ts'],
                Demo: Changes,
            },
            {
                path: 'search-by-words',
                title: 'Search by words',
                text: 'A text is searched as in a search box, and the words found are marked.',
                tags: ['searchable', 'Matches', 'Rank', 'Highlight', 'full text', 'keyword', 'phrase', 'snippet', 'language'],
                process: 'SearchArticles',
                files: ['processes/search-articles.process.ts', 'tables/articles.ts'],
                Demo: SearchByWords,
            },
            {
                path: 'access-rights',
                title: 'Access rights',
                text: 'A table says who may read it, and the host refuses everyone else.',
                tags: ['accessPolicy', 'security', 'permission', 'role', 'public', 'internal', 'external', 'anonymous', 'private', '403'],
                files: ['tables/suppliers.ts', 'tables/products.ts', 'tables/accounts.ts'],
                Demo: AccessRights,
            },
            {
                path: 'odata',
                title: 'OData',
                text: 'Another tool reads a table by its address, with a filter, an order and a page.',
                tags: ['$filter', '$select', '$orderby', 'REST', 'HTTP', 'integration', 'standard', 'metadata', 'paging'],
                files: ['tables/products.ts'],
                Demo: OData,
            },
            {
                path: 'export-import',
                title: 'Export and import',
                text: 'A table or a document store comes out as a file, and such a file goes back in.',
                tags: ['CSV', 'JSON', 'download', 'upload', 'spreadsheet', 'Excel', 'migration', 'file'],
                files: ['tables/products.ts', 'tables/orders.ts', 'documents/notes.ts'],
                Demo: ExportImport,
            },
        ],
    },
    {
        title: 'API and agents',
        features: [
            {
                path: 'routes',
                title: 'API routes',
                text: 'A process answers a route, and what it receives is checked before it starts.',
                tags: ['api trigger', 'HTTP', 'REST', 'endpoint', 'GET', 'POST', 'validation', 'input type', '400', '404', 'ctx.respond'],
                process: 'GetContact',
                files: ['processes/get-contact.process.ts', 'processes/create-contact.process.ts', 'processes/search-contacts.process.ts'],
                Demo: Routes,
            },
            {
                path: 'answers',
                title: 'Answers of every kind',
                text: 'A route answers with JSON, a file, a picture or a redirect.',
                tags: ['ctx.respond', 'CSV', 'image', 'PNG', 'bytes', 'text', 'download', 'header', 'Content-Type', 'cache', '302', '404'],
                process: 'Downloads',
                files: ['processes/downloads.process.ts'],
                Demo: Answers,
            },
            {
                path: 'uploads',
                title: 'Uploads',
                text: 'A route receives files, the process keeps the ones it wants, and shares one with a link.',
                tags: ['StoredFile', 'ctx.files', 'upload', 'multipart/form-data', 'FormData', 'file', 'image', 'photo', 'keep', 'read', 'delete', 'share', 'link', 'expiry', '413', '415'],
                process: 'UploadProductPhoto',
                files: ['processes/product-photo.process.ts', 'tables/products.ts'],
                Demo: Uploads,
            },
            {
                path: 'webhooks',
                title: 'Webhooks',
                text: 'Another service calls a route, and its signature proves who sent the event.',
                tags: ['signature', 'HMAC', 'rawBody', 'ctx.request', 'header', 'hash', 'timingSafeEqual', 'security', 'integration', 'callback', '401'],
                process: 'ParcelWebhook',
                files: ['processes/parcel-webhook.process.ts', 'processes/sign-parcel-event.process.ts'],
                Demo: Webhooks,
            },
            {
                path: 'rate-limit',
                title: 'Rate limits',
                text: 'A route takes so many requests a minute, and tells the others when to come back.',
                tags: ['rateLimit', '429', 'Retry-After', 'throttle', 'quota', 'abuse', 'protection'],
                process: 'AskBarista',
                files: ['processes/ask-barista.process.ts'],
                Demo: RateLimit,
            },
            {
                path: 'live-stream',
                title: 'Live streams',
                text: 'A page follows what happens on the server, without polling.',
                tags: ['ctx.streamSignals', 'SSE', 'server-sent events', 'real time', 'push', 'notification'],
                process: 'ContactEvents',
                files: ['processes/contact-events.process.ts'],
                Demo: LiveStream,
            },
            {
                path: 'rooms',
                title: 'Rooms',
                text: 'The pages of an app and the processes exchange typed messages live, and see who is there.',
                tags: ['defineRoom', 'ctx.room', 'cn.room', 'presence', 'real time', 'collaboration', 'multiplayer', 'cursor', 'chat', 'WebSocket', 'relay'],
                process: 'JoinCounter',
                files: ['processes/counter.process.ts'],
                Demo: Rooms,
            },
            {
                path: 'api-description',
                title: 'API description',
                text: 'The host describes your routes in OpenAPI, from the types of your code.',
                tags: ['OpenAPI', 'Swagger', 'documentation', 'schema', 'specification', 'client generator', 'types'],
                files: ['processes/create-contact.process.ts', 'processes/sales.process.ts'],
                Demo: ApiDescription,
            },
            {
                path: 'agent-tools',
                title: 'Tools for agents',
                text: 'An AI agent calls your processes as tools, and sees only what its user may start.',
                tags: ['MCP', 'mcp.tool', 'Model Context Protocol', 'AI', 'LLM', 'Claude', 'assistant', 'chat', 'query_data', 'describe_data'],
                process: 'FindProducts',
                files: ['processes/find-products.process.ts', 'processes/add-order.process.ts'],
                Demo: AgentTools,
            },
        ],
    },
    {
        title: 'People and apps',
        features: [
            {
                path: 'sign-in',
                title: 'Sign-in and roles',
                text: 'A process says who may start it, and the host turns everyone else away.',
                tags: ['auth', 'scope', 'public', 'internal', 'external', 'login', 'logout', 'ctx.user', 'security', 'authorization', '401', '403'],
                process: 'ReadTill',
                files: ['processes/who-may-start.process.ts'],
                Demo: WhoMayStart,
            },
            {
                path: 'questions',
                title: 'Questions to a person',
                text: 'A process asks someone to decide, and waits for the answer.',
                tags: ['ctx.userTask', 'user task', 'approval', 'form', 'human', 'inbox', 'review', 'assign', 'share link', 'deadline'],
                process: 'AskDiscount',
                files: ['processes/ask-discount.process.ts', 'tables/discounts.ts'],
                Demo: Questions,
            },
            {
                path: 'users',
                title: 'Users',
                text: 'A process reads the users of your organization, once an administrator has allowed it.',
                tags: ['ctx.users', 'ctx.permissions', 'permission', 'users.read', 'team', 'directory', 'roles', 'getRoles', 'account'],
                process: 'ListTeam',
                files: ['processes/list-team.process.ts', 'manifest.json#permissions'],
                Demo: Team,
            },
            {
                path: 'people-chat',
                title: 'Chat between people',
                text: 'The people signed in to an app see who is there, and write to everyone or to one of them.',
                tags: ['defineRoom', 'cn.room', 'presence', 'full', 'online', 'instant messaging', 'direct message', 'private message', 'room', 'real time'],
                process: 'JoinLounge',
                files: ['apps/pages/PeopleChat.tsx', 'processes/lounge.process.ts'],
                Demo: PeopleChat,
            },
            {
                path: 'whiteboard',
                title: 'Shared whiteboard',
                text: 'Everyone draws and writes on the same board at once, and sees the pointers of the others.',
                tags: ['collaboration', 'collaborative editing', 'cursor', 'pointer', 'presence', 'drawing', 'multiplayer', 'real time', 'defineRoom', 'cn.room', 'ctx.room', 'room'],
                process: 'KeepShape',
                files: ['apps/pages/Whiteboard.tsx', 'processes/whiteboard.process.ts', 'tables/shapes.ts'],
                wide: true,
                Demo: Whiteboard,
            },
            {
                path: 'video-calls',
                title: 'Video calls',
                text: 'Two browsers find each other through a room, and the video goes straight from one to the other.',
                tags: ['WebRTC', 'RTCPeerConnection', 'signaling', 'peer to peer', 'camera', 'webcam', 'video conference', 'call', 'cn.room', 'room'],
                process: 'JoinCallLobby',
                files: ['apps/pages/VideoCalls.tsx', 'processes/call-lobby.process.ts'],
                Demo: VideoCalls,
            },
            {
                path: 'notifications',
                title: 'Notifications',
                text: 'A process reaches someone on their phone or their desktop, even with the app closed.',
                tags: ['ctx.webPush', 'cn.push', 'web push', 'browser', 'phone', 'alert', 'service worker', 'subscribe'],
                process: 'AnnounceOrder',
                files: ['processes/announce-order.process.ts', 'apps/pages/Notifications.tsx'],
                Demo: Notifications,
            },
            {
                path: 'installable-app',
                title: 'Installable app',
                text: 'One section of its manifest, and the app goes on a phone or a desktop.',
                tags: ['PWA', 'pwa', 'progressive web app', 'offline', 'icon', 'service worker', 'mobile', 'home screen', 'app manifest'],
                files: ['apps/features.manifest.json#pwa'],
                Demo: InstallableApp,
            },
            {
                path: 'translations',
                title: 'Translations',
                text: 'The texts are in a CSV file, with a column for each language.',
                tags: ['i18n', 'localization', 'language', 'CSV', 'setLanguage', 'getLanguages', 'French', 'German', 'currency'],
                files: ['apps/i18n/menu.i18n.csv', 'apps/pages/Translations.tsx'],
                Demo: Translations,
            },
            {
                path: 'parameters',
                title: 'Parameters',
                text: 'Whoever installs the project sets its values, and the app reads those you let it see.',
                tags: ['ctx.params', 'cn.params', 'clientVisible', 'configuration', 'setting', 'secret', 'environment variable', 'default'],
                files: ['manifest.json#parameters', 'apps/pages/Parameters.tsx', 'processes/hello.process.ts'],
                Demo: Parameters,
            },
        ],
    },
    {
        title: 'Emails and PDFs',
        features: [
            {
                path: 'emails',
                title: 'Emails',
                text: 'A template is a function, a process fills it with its data, and a connector sends it.',
                tags: ['ctx.render.email', 'ctx.email', 'connector', 'send', 'template', 'react-email', 'HTML', 'newsletter', 'mail', 'rendering', 'preview', 'SMTP'],
                process: 'WriteWelcome',
                files: ['processes/write-welcome.process.ts', 'templates/welcome-email.tsx', 'manifest.json#mail'],
                connector: 'mail',
                Demo: Emails,
            },
            {
                path: 'pdfs',
                title: 'PDFs',
                text: 'A process prints a web page as a PDF, and the host keeps it.',
                tags: ['ctx.render.pdf', 'template', 'invoice', 'print', 'document', 'rendering', 'Chromium', 'Gotenberg', 'download', 'Decimal'],
                process: 'PrintInvoice',
                files: ['processes/print-invoice.process.ts', 'templates/invoice-pdf.tsx'],
                Demo: Pdfs,
            },
        ],
    },
    {
        title: 'Monetization',
        features: [
            {
                path: 'credits',
                title: 'Credits',
                text: 'A customer pays in advance, and spends as they go.',
                tags: ['ctx.credits', 'balance', 'prepaid', 'grant', 'spend', 'wallet', 'tokens', 'money', 'billing', '402', 'account'],
                process: 'DrinkCoffee',
                files: ['processes/coffee-card.process.ts'],
                Demo: Credits,
            },
            {
                path: 'meters',
                title: 'Usage meters',
                text: 'The host counts what each customer uses in a month, and you send the bill.',
                tags: ['ctx.meter', 'metering', 'usage', 'pay as you go', 'cap', 'limit', 'quota', 'billing', 'money', 'month', 'breakdown'],
                process: 'CountCups',
                files: ['processes/coffee-machines.process.ts'],
                Demo: Meters,
            },
            {
                path: 'subscriptions',
                title: 'Subscriptions',
                text: 'The host keeps track of what is paid, and tells a process when it ends.',
                tags: ['ctx.subscription', 'subscriptionEvent', 'plan', 'premium', 'recurring', 'renewal', 'grace', 'lapsed', 'billing', 'money', 'member'],
                process: 'RecordClubEvent',
                files: ['processes/coffee-club.process.ts', 'tables/club-events.ts'],
                Demo: Subscriptions,
            },
        ],
    },
    {
        title: 'Connectors',
        features: [
            {
                path: 'payments',
                title: 'Payments',
                text: 'The buyer pays on the page of a provider, and a process starts when it is done.',
                tags: ['ctx.payment', 'connector', 'connectorEvent', 'checkout', 'refund', 'Stripe', 'card', 'webhook', 'money', 'shop'],
                process: 'RecordPayment',
                files: ['processes/sell-mug.process.ts', 'manifest.json#payments', 'tables/payments.ts'],
                connector: 'payments',
                Demo: Payments,
            },
            {
                path: 'http-apis',
                title: 'HTTP APIs',
                text: 'A process calls an API by its paths. The address and the key stay with whoever installs the project.',
                tags: ['ctx.http', 'connector', 'REST', 'fetch', 'API key', 'OAuth', 'token', 'currency', 'exchange rate'],
                process: 'ConvertPrices',
                files: ['processes/convert-prices.process.ts', 'manifest.json#rates'],
                connector: 'rates',
                Demo: HttpApis,
            },
            {
                path: 'language-models',
                title: 'Language models',
                text: 'A model reads a text, and answers with data in the shape you ask.',
                tags: ['ctx.llm', 'connector', 'AI', 'LLM', 'Claude', 'OpenAI', 'GPT', 'Gemini', 'Ollama', 'JSON schema', 'structured output', 'prompt'],
                process: 'TakeOrder',
                files: ['processes/take-order.process.ts', 'manifest.json#reader'],
                connector: 'reader',
                Demo: LanguageModels,
            },
            {
                path: 'web-search',
                title: 'Web search',
                text: 'A model searches the web before it answers, and names the pages it read.',
                tags: ['ctx.llm', 'connector', 'AI', 'LLM', 'webSearch', 'citations', 'sources', 'research', 'Claude', 'OpenAI', 'hosted tools'],
                process: 'SearchTheWeb',
                files: ['processes/search-the-web.process.ts', 'manifest.json#reader'],
                connector: 'reader',
                Demo: WebSearch,
            },
            {
                path: 'decision-models',
                title: 'Decision models',
                text: 'A model answers questions with numbers, and the process decides.',
                tags: ['ctx.decision', 'connector', 'AI', 'Jev', 'TypeSafe', 'classification', 'score', 'confidence', 'sentiment', 'triage'],
                process: 'SortReview',
                files: ['processes/sort-review.process.ts', 'manifest.json#reviews'],
                connector: 'reviews',
                Demo: DecisionModels,
            },
            {
                path: 'git',
                title: 'Git repositories',
                text: 'A process reads the files of a repository, and commits them for the person who wrote them.',
                tags: ['ctx.git', 'connector', 'commit', 'version', 'history', 'conflict', 'author', 'GitHub', 'GitLab', 'files', 'content'],
                process: 'SaveRecipe',
                files: ['processes/recipe.process.ts', 'manifest.json#recipes'],
                connector: 'recipes',
                Demo: GitRepositories,
            },
            {
                path: 'object-storage',
                title: 'Object storage',
                text: 'A process shares files with the other systems that use your bucket.',
                tags: ['ctx.objectStorage', 'connector', 'bucket', 'S3', 'Azure Blob', 'files', 'upload', 'download', 'CSV', 'MinIO'],
                process: 'SharePrices',
                files: ['processes/share-prices.process.ts', 'manifest.json#bucket'],
                connector: 'bucket',
                Demo: ObjectStorage,
            },
            {
                path: 'file-transfer',
                title: 'File transfer',
                text: 'A process leaves files on the server of a partner, and finds theirs there.',
                tags: ['ctx.fileTransfer', 'connector', 'SFTP', 'FTP', 'upload', 'download', 'CSV', 'EDI', 'partner'],
                process: 'OrderSupplies',
                files: ['processes/order-supplies.process.ts', 'manifest.json#supplier'],
                connector: 'supplier',
                Demo: FileTransfer,
            },
            {
                path: 'text-messages',
                title: 'Text messages',
                text: 'A process writes to a phone.',
                tags: ['ctx.sms', 'connector', 'SMS', 'Twilio', 'phone', 'mobile', 'notification'],
                process: 'CoffeeReady',
                files: ['processes/coffee-ready.process.ts', 'manifest.json#texts'],
                connector: 'texts',
                Demo: TextMessages,
            },
            {
                path: 'chat',
                title: 'Chat',
                text: 'A process writes to the channel of a team, and another answers what is said there.',
                tags: ['ctx.chat', 'connector', 'connectorEvent', 'Slack', 'Microsoft Teams', 'Telegram', 'bot', 'message', 'channel'],
                process: 'TellTeam',
                files: ['processes/team-chat.process.ts', 'manifest.json#team'],
                connector: 'team',
                Demo: Chat,
            },
            {
                path: 'signing-keys',
                title: 'Signing keys',
                text: 'A process signs with a private key it never sees.',
                tags: ['ctx.signingKey', 'connector', 'JWT', 'JWS', 'JWKS', 'ES256', 'token', 'signature', 'public key', 'license'],
                process: 'IssuePass',
                files: ['processes/issue-pass.process.ts', 'manifest.json#passKey'],
                connector: 'passKey',
                Demo: SigningKeys,
            },
            {
                path: 'programs',
                title: 'Programs of the host',
                text: 'A process runs a program installed on the machine of the host, and reads what it prints.',
                tags: ['ctx.command', 'connector', 'executable', 'command line', 'CLI', 'tool', 'script', 'arguments', 'stdin', 'exit code'],
                process: 'SortProducts',
                files: ['processes/sort-products.process.ts', 'manifest.json#sorter'],
                connector: 'sorter',
                Demo: Programs,
            },
            {
                path: 'external-database',
                title: 'External databases',
                text: 'A process queries a database of yours with the language of its own tables.',
                tags: ['ctx.query', 'CNQL', 'connector', 'SQL', 'legacy', 'PostgreSQL', 'SQL Server', 'MySQL'],
                process: 'CrmInvoices',
                files: ['processes/crm-invoices.process.ts', 'external/crm.db-schema.xml'],
                connector: 'crm',
                Demo: ExternalDatabase,
            },
        ],
    },
];
