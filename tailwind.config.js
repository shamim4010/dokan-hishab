// preflight off: the existing styles stay untouched while screens move to Tailwind step by step.
module.exports={content:['./public/pro.js'],darkMode:['selector','body.dark'],corePlugins:{preflight:false},
theme:{extend:{colors:{surface:'var(--surface)',ink:'var(--text)',muted:'var(--muted)',line:'var(--border)',brand:'var(--brand)',soft:'var(--primary-soft)'}}}};
