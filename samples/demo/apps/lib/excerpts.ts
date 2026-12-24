// The JSON files of a project do not go into the build of its apps. These are the sections the pages
// show: tests/excerpts.test.ts compares them with the files.

/** Sections of JSON files, by the name of the file and of the section. */
export const EXCERPTS: Record<string, string> = {
    'manifest.json#permissions': `
"permissions": [
  {
    "name": "users.read",
    "optional": true,
    "description": "The Users page of the app lists the people of your organization."
  }
]`,
    'manifest.json#parameters': `
"parameters": [
  {
    "name": "welcomeMessage",
    "type": "string",
    "required": false,
    "default": "Hello from Codenotch",
    "clientVisible": true,
    "description": "What the Hello process answers. The app reads it too."
  },
  {
    "name": "maxResults",
    "type": "number",
    "required": false,
    "default": 25,
    "description": "A number, read by the HourlyDigest process."
  },
  {
    "name": "partnerApiKey",
    "type": "secret",
    "required": false,
    "description": "A secret: written here, never shown again, and without a default."
  }
]`,
    'manifest.json#payments': `
{
  "name": "payments",
  "type": "connector",
  "kind": "payment",
  "required": false,
  "description": "For the Payments page. Mock payment needs no account, on a development host."
}`,
    'manifest.json#recipes': `
{
  "name": "recipes",
  "type": "connector",
  "kind": "git",
  "required": false,
  "description": "For the Git repositories page. An empty repository on the host is enough."
}`,
    'manifest.json#bucket': `
{
  "name": "bucket",
  "type": "connector",
  "kind": "objectStorage",
  "required": false,
  "description": "For the Object storage page. Local folder needs no account, on a development host."
}`,
    'manifest.json#mail': `
{
  "name": "mail",
  "type": "connector",
  "kind": "email",
  "required": false,
  "description": "For the Emails page. Any SMTP server does, as one that only catches the emails."
}`,
    'manifest.json#rates': `
{
  "name": "rates",
  "type": "connector",
  "kind": "http",
  "required": false,
  "description": "For the HTTP APIs page. An API that gives the rates of the currencies."
}`,
    'manifest.json#reader': `
{
  "name": "reader",
  "type": "connector",
  "kind": "llm",
  "required": false,
  "description": "For the Language models page. A model of a provider, or one of your own."
}`,
    'manifest.json#reviews': `
{
  "name": "reviews",
  "type": "connector",
  "kind": "decision",
  "required": false,
  "description": "For the Decision models page. It needs an account of TypeSafe."
}`,
    'manifest.json#supplier': `
{
  "name": "supplier",
  "type": "connector",
  "kind": "fileTransfer",
  "required": false,
  "description": "For the File transfer page. Any SFTP server does."
}`,
    'manifest.json#texts': `
{
  "name": "texts",
  "type": "connector",
  "kind": "sms",
  "required": false,
  "description": "For the Text messages page. It needs an account of Twilio."
}`,
    'manifest.json#team': `
{
  "name": "team",
  "type": "connector",
  "kind": "chat",
  "required": false,
  "description": "For the Chat page. A bot of Slack, Microsoft Teams or Telegram."
}`,
    'manifest.json#passKey': `
{
  "name": "passKey",
  "type": "connector",
  "kind": "signingKey",
  "required": false,
  "description": "For the Signing keys page. A private key you make with one command."
}`,
    'manifest.json#sorter': `
{
  "name": "sorter",
  "type": "connector",
  "kind": "command",
  "required": false,
  "description": "For the Programs page. The sort program of the system does: it prints the lines it reads, in order."
}`,
    'apps/features.manifest.json#pwa': `
"pwa": {
  "name": "Codenotch Demo",
  "short_name": "Demo",
  "theme_color": "#115577",
  "background_color": "#f4f6f8",
  "icons": [
    { "src": "assets/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "assets/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}`,
};
