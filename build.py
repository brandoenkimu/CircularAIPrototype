#!/usr/bin/env python3
"""Generates every CircularAI HTML page from small templates so head/script
wiring stays identical on all pages. Run: python3 build.py"""
import os

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=Instrument+Serif:ital@1&display=swap" rel="stylesheet">'


def head(title, desc='CircularAI: AI-driven circular economy platform'):
    return f'''<!doctype html>
<html lang="en" data-bs-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="{desc}">
<meta name="referrer" content="no-referrer">
<title>{title}</title>
{FONTS}
<link rel="stylesheet" href="assets/vendor/bootstrap.min.css">
<link rel="stylesheet" href="assets/css/theme.css">
</head>'''


def scripts(extra=()):
    base = [
        'assets/vendor/bootstrap.bundle.min.js',
        'assets/js/core.js',
        'assets/js/layout.js',
        'assets/js/chat.js',
        'assets/js/pages.js'
    ] + list(extra)
    return '\n'.join(f'<script src="{s}" defer></script>' for s in base)


def page(fn, title, name, access, kind='public', extra=(), body=None, desc=None):
    acc = repr(access).replace("'", '"') if isinstance(access, list) else f'"{access}"'
    inline = f'<script>document.addEventListener("DOMContentLoaded",()=>CA.run("{name}",{acc}));</script>'

    if kind == 'app':
        main = f'''<div id="nav"></div>
<div class="container-xl py-4">
  <div class="row g-4">
    <aside class="col-lg-3 col-xl-2">
      <div id="side" aria-label="Section navigation"></div>
    </aside>
    <main class="col-lg-9 col-xl-10" id="view" tabindex="-1">
      <div class="skeleton" style="height:240px"></div>
    </main>
  </div>
</div>
<div id="foot"></div>'''
    elif kind == 'public':
        main = f'''<div id="nav"></div>
<main class="container-xl py-5" id="view" tabindex="-1">
  <div class="skeleton" style="height:320px"></div>
</main>
<div id="foot"></div>'''
    elif kind == 'auth':
        main = body
    else:
        main = body

    out = head(title, desc or 'CircularAI') + f'''
<body>
{main}
{scripts(extra)}
{inline}
</body>
</html>
'''
    open(fn, 'w').write(out)


# ---------- public ----------
page('marketplace.html', 'Marketplace | CircularAI', 'marketplace', 'public')
page('scan.html', 'AI Scan | CircularAI', 'scan', 'public')
page('impact.html', 'Impact | CircularAI', 'impact', 'public', extra=['assets/js/roles.js'])

# roles.js must load before pages run; add to all non-public pages as well
RO = ['assets/js/roles.js']
AD = ['assets/js/roles.js', 'assets/js/admin.js']

page('support.html', 'Support | CircularAI', 'support', 'public', kind='custom', body='''<div id="nav"></div>
<main class="container-xl py-5">
  <div class="eyebrow">Support</div>
  <h1 class="display-6 mb-4">We are here to help</h1>
  <div class="row g-4">
    <div class="col-lg-6">
      <div class="card h-100">
        <div class="card-body">
          <h2 class="h5">Contact the team</h2>
          <div id="tkArea"></div>
        </div>
      </div>
    </div>
    <div class="col-lg-6">
      <div class="card h-100">
        <div class="card-body">
          <h2 class="h5 mb-3">Quick answers</h2>
          <div class="accordion" id="faq">
            <div class="accordion-item bg-transparent">
              <h3 class="accordion-header">
                <button class="accordion-button collapsed bg-transparent shadow-none" data-bs-toggle="collapse" data-bs-target="#f1">How do I schedule a pickup?</button>
              </h3>
              <div id="f1" class="accordion-collapse collapse" data-bs-parent="#faq">
                <div class="accordion-body text-secondary small">Sign in as a waste generator, open Pickups and press Request pickup. Nearby collectors are notified.</div>
              </div>
            </div>
            <div class="accordion-item bg-transparent">
              <h3 class="accordion-header">
                <button class="accordion-button collapsed bg-transparent shadow-none" data-bs-toggle="collapse" data-bs-target="#f2">How are collectors paid?</button>
              </h3>
              <div id="f2" class="accordion-collapse collapse" data-bs-parent="#faq">
                <div class="accordion-body text-secondary small">Collectors see earnings per completed job. Payments connect to M-Pesa in Phase 2.</div>
              </div>
            </div>
            <div class="accordion-item bg-transparent">
              <h3 class="accordion-header">
                <button class="accordion-button collapsed bg-transparent shadow-none" data-bs-toggle="collapse" data-bs-target="#f3">Why was my listing flagged?</button>
              </h3>
              <div id="f3" class="accordion-collapse collapse" data-bs-parent="#faq">
                <div class="accordion-body text-secondary small">Listings with unusual weights are checked by the anomaly detector and reviewed by an admin.</div>
              </div>
            </div>
            <div class="accordion-item bg-transparent">
              <h3 class="accordion-header">
                <button class="accordion-button collapsed bg-transparent shadow-none" data-bs-toggle="collapse" data-bs-target="#f4">Is my data safe?</button>
              </h3>
              <div id="f4" class="accordion-collapse collapse" data-bs-parent="#faq">
                <div class="accordion-body text-secondary small">Passwords are hashed, sessions expire, actions are audited. See the <a href="terms-privacy.html">privacy notice</a>.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</main>
<div id="foot"></div>''', extra=RO)

# support needs CA.run to call CA.P.support
page('how-it-works.html', 'How it works | CircularAI', 'none', 'public', kind='custom', body='''<div id="nav"></div>
<main class="container-xl py-5">
  <div class="eyebrow">How it works</div>
  <h1 class="display-6 mb-2">The system behind the platform</h1>
  <p class="text-secondary mb-4" style="max-width:680px">Each stage maps to a component in the project proposal. Formulas shown are the ones this prototype uses.</p>
  <div class="row g-3">
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <div class="fico"><i data-ic="scan"></i></div>
          <h2 class="h5">1. Waste recognition</h2>
          <p class="text-secondary small mb-0">Production: EfficientNet fine-tuned by transfer learning, YOLO for photos with several items. This prototype uses a colour and texture stand-in so the flow can be tried.</p>
        </div>
      </div>
    </div>
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <div class="fico"><i data-ic="trend"></i></div>
          <h2 class="h5">2. Recovery estimate</h2>
          <div class="code">recovered_kg = quantity × base_rate × quality
value_KES    = recovered_kg × market_price
CO2e_saved   = quantity × factor</div>
        </div>
      </div>
    </div>
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <div class="fico"><i data-ic="store"></i></div>
          <h2 class="h5">3. Matching</h2>
          <div class="code">S = 0.40·material + 0.25·distance
  + 0.20·quantity_fit + 0.15·reliability</div>
          <p class="text-secondary small mt-2 mb-0">Weights are starting values, tuned on test scenarios.</p>
        </div>
      </div>
    </div>
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <div class="fico"><i data-ic="route"></i></div>
          <h2 class="h5">4. Collection routing</h2>
          <p class="text-secondary small mb-0">Nearest-neighbour tour improved by 2-opt swaps. Production adds OR-Tools with time windows and vehicle capacity.</p>
        </div>
      </div>
    </div>
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <div class="fico"><i data-ic="chart"></i></div>
          <h2 class="h5">5. Predictive analytics</h2>
          <p class="text-secondary small mb-0">Monthly volumes are forecast by trend and seasonality. Production compares XGBoost and LSTM against this baseline.</p>
        </div>
      </div>
    </div>
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <div class="fico"><i data-ic="db"></i></div>
          <h2 class="h5">6. Data platform</h2>
          <p class="text-secondary small mb-0">Operational data feeds a warehouse with a star schema for OLAP, mining and model retraining, all visible to administrators.</p>
        </div>
      </div>
    </div>
  </div>
  <h2 class="h4 mt-5 mb-3">Architecture</h2>
  <div class="row g-3">
    <div class="col-md-3">
      <div class="node h-100">
        <b>Clients</b>
        <p class="text-secondary small mb-0">Web now, Flutter app next, optional IoT bin sensors</p>
      </div>
    </div>
    <div class="col-md-3">
      <div class="node h-100">
        <b>API</b>
        <p class="text-secondary small mb-0">Django REST Framework with role permissions and Channels for real time</p>
      </div>
    </div>
    <div class="col-md-3">
      <div class="node h-100">
        <b>Data</b>
        <p class="text-secondary small mb-0">PostgreSQL + PostGIS on Supabase, Supabase Storage for images</p>
      </div>
    </div>
    <div class="col-md-3">
      <div class="node h-100">
        <b>AI services</b>
        <p class="text-secondary small mb-0">Model server for vision, recovery, forecasting and routing</p>
      </div>
    </div>
  </div>
  <h2 class="h4 mt-5 mb-3">Security and performance</h2>
  <div class="row g-3">
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <b>Security</b>
          <ul class="small text-secondary mb-0 mt-2">
            <li>PBKDF2-SHA256 password hashing with per-user salt</li>
            <li>Role-based route guards and audited access denials</li>
            <li>Login lockout, idle session timeout, tab-scoped sessions</li>
            <li>All user text escaped before display, strict input validation</li>
            <li>Hash-chained audit log with integrity verification</li>
          </ul>
        </div>
      </div>
    </div>
    <div class="col-md-6">
      <div class="card h-100">
        <div class="card-body">
          <b>Speed</b>
          <ul class="small text-secondary mb-0 mt-2">
            <li>No framework runtime, scripts deferred, small payloads</li>
            <li>Hand-written SVG charts instead of heavy chart libraries</li>
            <li>Debounced search, event delegation, minimal DOM updates</li>
            <li>Pages are static HTML, ready for CDN caching</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</main>
<div id="foot"></div>''', extra=RO)

page('terms-privacy.html', 'Terms and Privacy | CircularAI', 'none', 'public', kind='custom', body='''<div id="nav"></div>
<main class="container-xl py-5" style="max-width:820px">
  <div class="eyebrow">Legal</div>
  <h1 class="display-6 mb-4">Terms of Service and Privacy</h1>
  <p class="text-secondary">This is a student project prototype. The text below describes how the prototype behaves. It is not legal advice.</p>
  <h2 class="h5 mt-4">What we store</h2>
  <p class="text-secondary">Your name, email, role, area and the actions you take (scans, listings, offers, pickups, messages). In this web prototype the data stays in your own browser. In production it will be stored in PostgreSQL on Supabase.</p>
  <h2 class="h5 mt-4">Images</h2>
  <p class="text-secondary">Photos you scan are processed in your browser and are not uploaded in this prototype.</p>
  <h2 class="h5 mt-4">Security</h2>
  <p class="text-secondary">Passwords are salted and hashed. Sessions expire after inactivity. Administrative actions are written to a tamper-evident audit log.</p>
  <h2 class="h5 mt-4">Your choices</h2>
  <p class="text-secondary">You can edit your profile, change your password and log out at any time from Profile and settings.</p>
  <h2 class="h5 mt-4">Acceptable use</h2>
  <p class="text-secondary">List only material you are entitled to sell. Do not post misleading quantities or prices. Accounts that do may be suspended.</p>
</main>
<div id="foot"></div>''', extra=RO)

page('404.html', 'Page not found | CircularAI', 'none', 'public', kind='custom', body='''<div id="nav"></div>
<main class="container-xl py-5 text-center">
  <div style="width:120px;margin:2rem auto" data-logo></div>
  <h1 class="display-5">Page not found</h1>
  <p class="text-secondary">That page does not exist or has moved.</p>
  <a class="btn btn-accent" href="index.html">Back to home</a>
</main>''', extra=RO)


# ---------- auth ----------
def auth(fn, title, name, flip, h, sub, form):
    body = f'''<div class="auth {'flip' if flip else ''}">
  <section class="heroside" id="hero" data-h='{h}' data-sub="{sub}" aria-hidden="false"></section>
  <section class="formside">
    <div class="authtop">
      <a class="btn btn-soft btn-sm" href="index.html">Home</a>
      <div class="dropdown">
        <button class="iconbtn" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-label="Themes"><i data-ic="palette"></i></button>
        <div class="dropdown-menu dropdown-menu-end p-3" id="authTheme" style="width:270px"></div>
      </div>
    </div>
    {form}
  </section>
</div>'''
    page(fn, title, name, 'public', kind='auth', body=body, extra=RO)


SOC = '<div class="soc">' + ''.join(f'<a href="support.html" aria-label="{i}"><i data-ic="{i}"></i></a>' for i in ['phone', 'mail', 'globe', 'chat']) + '</div>'

BR = '<div class="brand mb-4"><span data-logo style="width:36px;height:36px;display:inline-block"></span><span>Circular<b class="grad">AI</b></span></div>'

auth('login.html', 'Login | CircularAI', 'login', False, '<h2>Welcome back to <span class="grad">CircularAI</span></h2>', 'Sign in to scan, list, collect and track the value in your waste.', f'''<div class="box reveal">{BR}
  <h1 class="h2">Welcome Back</h1>
  <p class="text-secondary mb-4">Login to your CircularAI account</p>
  <form id="lf" novalidate>
    <div class="mb-3">
      <label class="form-label small text-secondary" for="le">Email</label>
      <div class="input-icon">
        <i data-ic="mail"></i>
        <input class="form-control" id="le" type="email" autocomplete="username" placeholder="Enter your email">
      </div>
      <div class="small text-danger mt-1" id="lee"></div>
    </div>
    <div class="mb-2">
      <label class="form-label small text-secondary" for="lp">Password</label>
      <div class="input-icon">
        <i data-ic="lock"></i>
        <input class="form-control" id="lp" type="password" autocomplete="current-password" placeholder="Enter your password">
        <button type="button" class="eye" data-eye aria-label="Show password"><i data-ic="eye"></i></button>
      </div>
      <div class="small text-danger mt-1" id="lpe"></div>
    </div>
    <div class="text-end mb-3"><a href="#" class="small" data-forgot>Forgot password?</a></div>
    <button class="btn btn-accent btn-lg w-100" id="lbtn" type="submit">Login</button>
  </form>
  <div class="or">or</div>
  <button class="btn btn-soft btn-lg w-100" data-google><i data-ic="google"></i> Login with Google</button>
  <p class="text-center small text-secondary mt-3 mb-3">Don't have an account? <a href="signup.html" class="fw-semibold">Sign up</a></p>
  <div class="text-center xs text-secondary mb-2">Demo accounts (password demo1234)</div>
  <div class="d-flex flex-wrap gap-2 justify-content-center">
    <button class="badge badge-soft border-0" data-demo="amina@circularai.app">Generator</button>
    <button class="badge badge-soft border-0" data-demo="kevin@circularai.app">Collector</button>
    <button class="badge badge-soft border-0" data-demo="greenloop@circularai.app">Buyer</button>
    <button class="badge badge-soft border-0" data-demo="help@circularai.app">Support</button>
    <button class="badge badge-soft border-0" data-demo="admin@circularai.app">Admin</button>
  </div>
  {SOC}
</div>''')

auth('signup.html', 'Sign up | CircularAI', 'signup', True, '<h2>Join the <span class="grad">circular economy</span></h2>', 'Create an account to turn waste into traceable value, on web and soon on mobile.', f'''<div class="box reveal">{BR}
  <h1 class="h2">Create Account</h1>
  <p class="text-secondary mb-4">Sign up to get started</p>
  <form id="sf" novalidate>
    <div class="mb-3">
      <label class="form-label small text-secondary" for="sn">Full Name</label>
      <div class="input-icon">
        <i data-ic="user"></i>
        <input class="form-control" id="sn" autocomplete="name" placeholder="Enter your full name" maxlength="60">
      </div>
      <div class="small text-danger mt-1" id="sne"></div>
    </div>
    <div class="mb-3">
      <label class="form-label small text-secondary" for="se">Email</label>
      <div class="input-icon">
        <i data-ic="mail"></i>
        <input class="form-control" id="se" type="email" autocomplete="email" placeholder="Enter your email">
      </div>
      <div class="small text-danger mt-1" id="see"></div>
    </div>
    <div class="mb-3">
      <label class="form-label small text-secondary" for="sr">I am a</label>
      <select class="form-select" id="sr">
        <option value="generator">Waste generator (household or business)</option>
        <option value="collector">Collector or transporter</option>
        <option value="buyer">Recycler or buyer</option>
      </select>
    </div>
    <div class="mb-3">
      <label class="form-label small text-secondary" for="sp">Password</label>
      <div class="input-icon">
        <i data-ic="lock"></i>
        <input class="form-control" id="sp" type="password" autocomplete="new-password" placeholder="Create a password">
        <button type="button" class="eye" data-eye aria-label="Show password"><i data-ic="eye"></i></button>
      </div>
      <div class="pw-meter"><i id="pwb"></i></div>
      <div class="small text-danger mt-1" id="spe"></div>
    </div>
    <div class="mb-3">
      <label class="form-label small text-secondary" for="sc">Confirm Password</label>
      <div class="input-icon">
        <i data-ic="lock"></i>
        <input class="form-control" id="sc" type="password" autocomplete="new-password" placeholder="Confirm your password">
      </div>
      <div class="small text-danger mt-1" id="sce"></div>
    </div>
    <div class="form-check mb-1">
      <input class="form-check-input" type="checkbox" id="st">
      <label class="form-check-label small" for="st">I agree to the <a href="terms-privacy.html" target="_blank">Terms of Service</a> and <a href="terms-privacy.html" target="_blank">Privacy Policy</a></label>
    </div>
    <div class="small text-danger mb-3" id="ste"></div>
    <button class="btn btn-accent btn-lg w-100" id="sbtn" type="submit">Sign Up</button>
  </form>
  <div class="or">or</div>
  <button class="btn btn-soft btn-lg w-100" data-google><i data-ic="google"></i> Sign up with Google</button>
  <p class="text-center small text-secondary mt-3 mb-0">Already have an account? <a href="login.html" class="fw-semibold">Login</a></p>
  {SOC}
</div>''')


# ---------- app pages ----------
def app(fn, title, name, roles, extra=RO):
    page(fn, title + ' | CircularAI', name, roles, kind='app', extra=extra)


ALL = ['generator', 'collector', 'buyer', 'support', 'admin']

app('dashboard-generator.html', 'Dashboard', 'dashGenerator', ['generator'])
app('dashboard-collector.html', 'Dashboard', 'dashCollector', ['collector'])
app('dashboard-buyer.html', 'Dashboard', 'dashBuyer', ['buyer'])
app('dashboard-support.html', 'Dashboard', 'dashSupport', ['support'])
app('my-listings.html', 'My listings', 'myListings', ['generator'])
app('pickups.html', 'Pickups', 'pickups', ['generator', 'collector'])
app('routes.html', 'Route planner', 'routes', ['collector'])
app('orders.html', 'Orders and offers', 'orders', ['buyer'])
app('analytics.html', 'Analytics', 'analytics', ['generator', 'collector', 'buyer'])
app('notifications.html', 'Notifications', 'notifications', ALL)
app('profile.html', 'Profile and settings', 'profile', ALL)
app('support-desk.html', 'Ticket desk', 'supportDesk', ['support', 'admin'])
page('chat.html', 'Messages | CircularAI', 'chatP', ALL, kind='app', extra=RO)

for fn, t, n in [
    ('admin.html', 'Admin overview', 'admin'),
    ('admin-users.html', 'Users and roles', 'adminUsers'),
    ('admin-audit.html', 'Audit logs', 'adminAudit'),
    ('admin-errors.html', 'Error tracker', 'adminErrors'),
    ('admin-health.html', 'Fault tolerance', 'adminHealth'),
    ('admin-analytics.html', 'Data analytics', 'adminAnalytics'),
    ('admin-warehouse.html', 'Data warehouse', 'adminWarehouse'),
    ('admin-mining.html', 'Data mining', 'adminMining'),
    ('admin-training.html', 'Model training', 'adminTraining'),
    ('admin-models.html', 'Model registry', 'adminModels')
]:
    app(fn, t, n, ['admin'], extra=AD)

# alias for chat


# ---------- landing page ----------
def ic(n):
    return f'<i data-ic="{n}"></i>'


comp = [
    ('scan', 'AI Waste Recognition', 'Photograph an item and get its material class, confidence and a heat map of what the model looked at.'),
    ('trend', 'Material Recovery Intelligence', 'Estimate recoverable weight and value from quantity, material and contamination.'),
    ('store', 'Intelligent Recycling Marketplace', 'Match surplus material to buyers by material, distance, quantity and reliability.'),
    ('route', 'Smart Collection Optimisation', 'Plan pickup routes that cut kilometres and fuel for collectors.'),
    ('chart', 'Predictive Waste Analytics', 'Forecast waste volumes by area and material to plan capacity.'),
    ('shield', 'Admin and trust layer', 'Audit logs, error tracking, fault-tolerance monitoring, a data warehouse and model training for administrators.')
]

steps = [
    ('Snap', 'Upload a photo of the waste. The model names the material and shows its confidence.'),
    ('Estimate', 'Enter the quantity and condition. Recovery weight and value are calculated.'),
    ('Match', 'Buyers are ranked by a match score using material, distance, quantity and reliability.'),
    ('Collect', 'A collector accepts the job and an optimised route is planned.')
]

roles = [
    ('Waste generators', 'Scan, list material, request pickups and track your impact.', 'user'),
    ('Collectors', 'Accept pickups, plan routes and track earnings.', 'truck'),
    ('Recyclers and buyers', 'Find matched supply, place offers and post demand.', 'box'),
    ('Administrators and support', 'Monitor health, audit actions, analyse data and train models.', 'shield')
]

mats = ['PET plastic', 'HDPE plastic', 'Glass', 'Aluminium', 'Cardboard and paper', 'Organic waste', 'E-waste', 'Textiles', 'Scrap metal']

marq = ''.join(f'<span>{m}</span><span class="grad">•</span>' for m in mats) * 2

rows = [
    ('Recognise', 'AI Waste Recognition', 'Photograph an item and get its material class, a confidence score and a heat map of what the model looked at.', 'scan.html'),
    ('Recover', 'Material Recovery Intelligence', 'Quantity × recovery rate × quality gives recoverable weight, value and CO₂e saved before anything moves.', 'scan.html'),
    ('Exchange', 'Intelligent Recycling Marketplace', 'Buyers are ranked per listing by a match score over material, distance, quantity fit and reliability.', 'marketplace.html'),
    ('Collect', 'Smart Collection Optimisation', 'Nearest-neighbour tours improved by 2-opt cut kilometres for collectors.', 'login.html'),
    ('Predict', 'Predictive Waste Analytics', 'Trend and seasonality forecasts show where volume will land next month.', 'impact.html'),
    ('Govern', 'Admin and trust layer', 'Hash-chained audit logs, error tracking, failover monitoring, a warehouse and model training.', 'login.html')
]

roles = [
    ('generator', 'Waste generators', [
        'Scan items and list recovered material',
        'Request pickups with one form',
        'Track kilograms, value and CO₂e avoided',
        'Chat with collectors and buyers'
    ]),
    ('collector', 'Collectors', [
        'See open requests near you',
        'Accept jobs and plan the shortest tour',
        'Mark pickups complete and track earnings',
        'Message generators directly'
    ]),
    ('buyer', 'Recyclers and buyers', [
        'Match scores rank supply for your plant',
        'Make offers and post demand',
        'Follow orders and offer status',
        'Supply analytics by material'
    ]),
    ('admin', 'Administrators', [
        'Audit logs with integrity verification',
        'Error tracker and fault-tolerance console',
        'Warehouse, OLAP, mining and model training',
        'Users, roles and model registry'
    ])
]

landing = f'''<div id="nav"></div>
<header class="container-xl hero">
  <div class="glow"></div>
  <div class="row align-items-center g-4">
    <div class="col-lg-6 reveal">
      <div class="d-flex align-items-center gap-2 mb-4 small text-secondary"><span class="dot"></span> CircularAI Web Preview</div>
      <h1 class="hero-type mb-4">Waste in.<br><span class="serif grad">Value out.</span></h1>
      <p class="lead text-secondary mb-4" style="max-width:520px">CircularAI recognises waste from a photo, estimates what can be recovered, and connects it with the collectors and recyclers who can use it. Browse as a guest or sign in to list, collect and buy.</p>
      <div class="d-flex flex-wrap gap-2" id="heroCta"><a class="btn btn-accent btn-lg" href="scan.html">{ic('scan')} Scan an item</a><a class="btn btn-soft btn-lg" href="marketplace.html">{ic('store')} Browse the market</a></div>
      <div class="d-flex flex-wrap gap-4 mt-4 small text-secondary"><span>{ic('check')} No account to explore</span><span>{ic('check')} English · Kiswahili</span><span>{ic('check')} Mobile app next</span></div>
    </div>
    <div class="col-lg-6 reveal" style="animation-delay:.15s"><div id="conveyor"></div></div>
  </div>
</header>
<div class="marq" aria-hidden="true"><div>{marq}</div></div>
<section class="container-xl sec">
  <div class="row g-5 align-items-end">
    <div class="col-lg-6" data-rv>
      <div class="eyebrow">The problem</div>
      <div class="bignum grad">3.40<span style="font-size:.4em"> bn t</span></div>
      <p class="text-secondary mt-2 mb-0">of waste a year by 2050, projected by the World Bank (Kaza et al., 2018).</p>
    </div>
    <div class="col-lg-6" data-rv="120">
      <h2 class="h3 mb-3">Value is lost where material is mixed, unlabelled and unsold.</h2>
      <div class="fact d-flex gap-3 align-items-baseline"><b class="grad">1</b><span class="text-secondary">Nobody can name or grade the material at the source.</span></div>
      <div class="fact d-flex gap-3 align-items-baseline"><b class="grad">2</b><span class="text-secondary">Recovery value is guessed, so prices are unfair.</span></div>
      <div class="fact d-flex gap-3 align-items-baseline"><b class="grad">3</b><span class="text-secondary">Supply and demand rarely meet, so loads travel far for nothing.</span></div>
    </div>
  </div>
</section>
<section class="container-xl pb-5">
  <div class="d-flex flex-wrap align-items-end gap-3 mb-3" data-rv>
    <div>
      <div class="eyebrow">From the field</div>
      <h2 class="display-6 mb-0">Four stages, one traceable loop</h2>
    </div>
  </div>
  <div id="carouselMount" data-rv="100"></div>
</section>
<section class="band">
  <div class="container-xl sec">
    <div class="row g-5 align-items-center">
      <div class="col-lg-5" data-rv><div id="loopMount"></div></div>
      <div class="col-lg-7" data-rv="120">
        <div class="eyebrow">How it works</div>
        <h2 class="display-6 mb-4">From a photo to a sale</h2>
        <div class="timeline">
          <div><b>Snap.</b> <span class="text-secondary">Upload a photo. The model names the material and shows its confidence.</span></div>
          <div><b>Estimate.</b> <span class="text-secondary">Enter quantity and condition. Recoverable weight and value are calculated.</span></div>
          <div><b>Match.</b> <span class="text-secondary">Buyers are ranked by S = 0.40 material + 0.25 distance + 0.20 quantity + 0.15 reliability.</span></div>
          <div><b>Collect.</b> <span class="text-secondary">A collector accepts the job and gets an optimised route.</span></div>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="container-xl sec">
  <div class="eyebrow" data-rv>Platform</div>
  <h2 class="display-6 mb-4" data-rv>Six parts that work as one</h2>
  <div>''' + ''.join(
    f'<a class="plat-row" href="{h}" data-rv="{i*60}"><span class="n">0{i+1}</span><div><div class="xs text-secondary text-uppercase" style="letter-spacing:.14em">{k}</div><h3>{t}</h3><p class="text-secondary small mb-0 mt-1" style="max-width:640px">{d}</p></div><span class="go">{ic("route") if False else "→"}</span></a>'
    for i, (k, t, d, h) in enumerate(rows)
) + f'''</div>
</section>
<section class="band">
  <div class="container-xl sec">
    <div class="d-flex flex-wrap align-items-end gap-3 mb-3" data-rv>
      <div>
        <div class="eyebrow">Live marketplace</div>
        <h2 class="display-6 mb-0">Open material near you</h2>
      </div>
      <a class="btn btn-soft ms-auto" href="marketplace.html">See all listings</a>
    </div>
    <div class="row g-3" id="homeListings"></div>
  </div>
</section>
<section class="container-xl sec">
  <div class="row g-4 text-center text-md-start">
    <div class="col-md-4" data-rv>
      <div class="bignum grad" style="font-size:clamp(3rem,7vw,5.5rem)" data-count data-dec="0">0</div>
      <p class="text-secondary mb-0">tonnes of material in the demo dataset</p>
    </div>
    <div class="col-md-4" data-rv="100">
      <div class="bignum grad" style="font-size:clamp(3rem,7vw,5.5rem)" data-count data-dec="1">0</div>
      <p class="text-secondary mb-0">tonnes CO₂e avoided (indicative factors)</p>
    </div>
    <div class="col-md-4" data-rv="200">
      <div class="bignum grad" style="font-size:clamp(3rem,7vw,5.5rem)" data-count data-dec="1">0</div>
      <p class="text-secondary mb-0">million KES of recovered value</p>
    </div>
  </div>
  <p class="xs text-secondary mt-3 mb-0">Demo data used to build and test the platform.</p>
</section>
<section class="band">
  <div class="container-xl sec">
    <div class="eyebrow" data-rv>Who it is for</div>
    <h2 class="display-6 mb-4" data-rv>A workspace for every role</h2>
    <div class="role-tabs d-flex flex-wrap gap-2 mb-4" id="roleTabs">''' + ''.join(
        f'<button class="btn btn-soft {"active" if i==0 else ""}" data-role="{r}">{t}</button>'
        for i, (r, t, _) in enumerate(roles)
    ) + '</div>' + ''.join(
        f'<div class="role-pane card" data-pane="{r}" {"" if i==0 else "hidden"}><div class="card-body p-4"><h3 class="h4 mb-3">{t}</h3><ul class="mb-4 text-secondary">' + ''.join(f'<li class="mb-1">{x}</li>' for x in L) + '</ul><a class="btn btn-accent" href="signup.html">Create a free account</a></div></div>'
        for i, (r, t, L) in enumerate(roles)
    ) + f'''</div>
</section>
<section class="container-xl sec">
  <div class="eyebrow">FAQ</div>
  <h2 class="display-6 mb-4">Questions people ask</h2>
  <div class="accordion" id="faq" style="max-width:760px">
    <div class="accordion-item bg-transparent">
      <h3 class="accordion-header">
        <button class="accordion-button collapsed bg-transparent shadow-none" data-bs-toggle="collapse" data-bs-target="#q1">Do I need an account?</button>
      </h3>
      <div id="q1" class="accordion-collapse collapse" data-bs-parent="#faq">
        <div class="accordion-body text-secondary small">No. Guests can browse the marketplace, run the AI scan and read about the platform. An account is needed to list, buy, collect and chat.</div>
      </div>
    </div>
    <div class="accordion-item bg-transparent">
      <h3 class="accordion-header">
        <button class="accordion-button collapsed bg-transparent shadow-none" data-bs-toggle="collapse" data-bs-target="#q2">How accurate is the scan?</button>
      </h3>
      <div id="q2" class="accordion-collapse collapse" data-bs-parent="#faq">
        <div class="accordion-body text-secondary small">This web preview uses a demonstration classifier. The production model is an EfficientNet trained on public and local data, and its per-class results will be published after testing.</div>
      </div>
    </div>
    <div class="accordion-item bg-transparent">
      <h3 class="accordion-header">
        <button class="accordion-button collapsed bg-transparent shadow-none" data-bs-toggle="collapse" data-bs-target="#q3">Where do recovery figures come from?</button>
      </h3>
      <div id="q3" class="accordion-collapse collapse" data-bs-parent="#faq">
        <div class="accordion-body text-secondary small">Quantity × a base recovery rate × a quality factor. Base rates are indicative values from published recycling literature and recycler interviews.</div>
      </div>
    </div>
  </div>
</section>
<section class="container-xl pb-5" data-rv>
  <div class="card text-center" style="background:linear-gradient(135deg,color-mix(in srgb,var(--a1) 20%,var(--panel)),color-mix(in srgb,var(--a2) 20%,var(--panel)))">
    <div class="card-body py-5">
      <h2 class="display-6">Start closing the loop</h2>
      <p class="text-secondary my-3">Create a free account or try a demo role in one click.</p>
      <div class="d-flex justify-content-center flex-wrap gap-2"><a class="btn btn-accent btn-lg" href="signup.html">Create account</a><a class="btn btn-soft btn-lg" href="login.html">Use a demo account</a></div>
    </div>
  </div>
</section>
<div id="foot"></div>'''

page('index.html', 'CircularAI', 'home', 'public', kind='custom', body=landing, extra=RO + ['assets/js/scenes.js'])