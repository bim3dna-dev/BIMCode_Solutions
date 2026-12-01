-- KEYS share one hash slot. Only the final SET (or initial MSET) writes.
-- All other changes are to a private Lua table discarded on rejection/error.
local key, witness = KEYS[1], KEYS[2]
local action, binding, request, nonce = ARGV[1], cjson.decode(ARGV[2]), cjson.decode(ARGV[3]), ARGV[4]
local now = tonumber(redis.call('TIME')[1])
local DAY, PILOT, SESSION = 86400, 7 * 86400, 1800
local MAX_BYTES = 512 * 1024
local function reply(status, fields)
  fields = fields or {}
  fields.status, fields.nonce = status, nonce
  return cjson.encode(fields)
end
local function unavailable()
  return reply('unavailable')
end
local function zero()
  return { '0', '0', '0' }
end

-- Decimal digits keep even an anomalously large settlement exact. Lua/cjson
-- numbers are used only for small bounded indexes and whole Unix seconds.
local function add(a, b)
  if a == '0' then
    return b
  end
  if b == '0' then
    return a
  end
  local i, j, carry, out = #a, #b, 0, ''
  while i > 0 or j > 0 or carry > 0 do
    local n = carry
    if i > 0 then
      n = n + string.byte(a, i) - 48
      i = i - 1
    end
    if j > 0 then
      n = n + string.byte(b, j) - 48
      j = j - 1
    end
    out = string.char(48 + n % 10) .. out
    carry = math.floor(n / 10)
  end
  assert(#out <= 32, 'Accounting range')
  return out
end
local function above(a, b)
  return #a > #b or (#a == #b and a > b)
end
local function maximum(a, b)
  if above(a, b) then
    return a
  else
    return b
  end
end
local function unsigned(value)
  return type(value) == 'string' and #value <= 32 and (value == '0' or string.match(value, '^[1-9]%d*$') ~= nil)
end
local function validAmount(amount, configured)
  if type(amount) ~= 'table' or #amount ~= 3 then
    return false
  end
  for i = 1, 3 do
    if not unsigned(amount[i]) or (configured and above(amount[i], '9007199254740991')) then
      return false
    end
  end
  return true
end
local function validPolicy(policy)
  local function integer(value, low, high)
    return type(value) == 'number' and value == math.floor(value) and value >= low and value <= high
  end
  if not integer(policy.maxReceipts, 2, 256) or not integer(policy.retentionDays, 30, 365) then
    return false
  end
  for _, scope in ipairs({ 'all', 'production', 'preview', 'development' }) do
    local limits = policy.limits[scope]
    if
      not limits
      or not validAmount(limits.day, true)
      or not validAmount(limits.month, true)
      or not unsigned(limits.pilotMicroUsd)
      or above(limits.pilotMicroUsd, '9007199254740991')
      or not integer(limits.maxActiveFinals, 0, 256)
    then
      return false
    end
  end
  return true
end
local function plus(a, b)
  return { add(a[1], b[1]), add(a[2], b[2]), add(a[3], b[3]) }
end
local function exceeds(a, b)
  return above(a[1], b[1]) or above(a[2], b[2]) or above(a[3], b[3])
end
local function fourZeros()
  return { all = zero(), production = zero(), preview = zero(), development = zero() }
end
local function book(row, env, amount)
  row.all = plus(row.all, amount)
  row[env] = plus(row[env], amount)
end

-- Gregorian civil date from whole days since 1970-01-01, in UTC.
local function periods(t)
  local z = math.floor(t / DAY) + 719468
  local era = math.floor(z / 146097)
  local doe = z - era * 146097
  local yoe =
    math.floor((doe - math.floor(doe / 1460) + math.floor(doe / 36524) - math.floor(doe / 146096)) / 365)
  local doy = doe - (365 * yoe + math.floor(yoe / 4) - math.floor(yoe / 100))
  local mp = math.floor((5 * doy + 2) / 153)
  local d = doy - math.floor((153 * mp + 2) / 5) + 1
  local m = mp + 3
  local y = era * 400 + yoe
  if m > 12 then
    m = m - 12
    y = y + 1
  end
  local month = string.format('%04d-%02d', y, m)
  return string.format('%s-%02d', month, d), month
end
local day, month = periods(now)
local ttl, witnessTtl = redis.call('PTTL', key), redis.call('PTTL', witness)
local ledger
local function save(status, fields, initial)
  ledger.last = now
  local json = cjson.encode(ledger)
  if #json > MAX_BYTES then
    return unavailable()
  end
  local sealed = redis.sha1hex(json) .. json
  local result = reply(status, fields)
  if initial then
    redis.call('MSET', key, sealed, witness, ledger.manifest)
  else
    redis.call('SET', key, sealed)
  end
  return result
end

if ttl == -2 and witnessTtl == -2 and action == 'verifyInitialization' then
  return reply('absent')
end
if ttl == -2 and witnessTtl == -2 and action == 'initialize' then
  if not validPolicy(request.config) then
    return unavailable()
  end
  for _, opening in ipairs(request.openings) do
    if not validAmount(opening.amount, true) then
      return unavailable()
    end
  end
  ledger = {
    schema = 1,
    pool = 'audit-credits',
    binding = binding,
    manifest = request.manifest,
    config = request.config,
    openings = request.openings,
    paused = true,
    incident = false,
    base = {},
    receipts = {},
    count = 0,
  }
  return save('initialized', nil, true)
end
if ttl ~= -1 or witnessTtl ~= -1 then
  return unavailable()
end
local sealed = redis.call('GET', key)
if #sealed <= 40 or #sealed > MAX_BYTES + 40 then
  return unavailable()
end
local json = string.sub(sealed, 41)
if redis.sha1hex(json) ~= string.sub(sealed, 1, 40) then
  return unavailable()
end
ledger = cjson.decode(json)
if
  ledger.schema ~= 1
  or ledger.pool ~= 'audit-credits'
  or ledger.manifest ~= redis.call('GET', witness)
  or ledger.binding.generation ~= binding.generation
  or ledger.binding.pilotId ~= binding.pilotId
  or ledger.binding.policyVersion ~= binding.policyVersion
  or ledger.binding.priceCardVersion ~= binding.priceCardVersion
  or type(ledger.paused) ~= 'boolean'
  or type(ledger.incident) ~= 'boolean'
  or not validPolicy(ledger.config)
  or now < ledger.last
then
  return unavailable()
end
if ledger.start then
  if ledger.finish ~= ledger.start + PILOT or not ledger.carry or not ledger.base.pilot then
    return unavailable()
  end
  for epochDay = math.floor(ledger.start / DAY), math.floor((ledger.finish - 1) / DAY) do
    local d, m = periods(epochDay * DAY)
    if not ledger.base[d] or not ledger.base[m] then
      return unavailable()
    end
  end
elseif not ledger.paused or not ledger.openings or ledger.count ~= 0 then
  return unavailable()
end

if action == 'initialize' or action == 'verifyInitialization' then
  if request.manifest == ledger.manifest then
    return reply('duplicate')
  end
  return reply('conflict')
end
if action == 'activate' then
  if ledger.start then
    return reply('duplicate')
  end
  ledger.start, ledger.finish, ledger.paused = now, now + PILOT, false
  ledger.base.pilot = fourZeros()
  ledger.carry = fourZeros()
  for epochDay = math.floor(now / DAY), math.floor((ledger.finish - 1) / DAY) do
    local d, m = periods(epochDay * DAY)
    ledger.base[d] = fourZeros()
    ledger.base[m] = ledger.base[m] or fourZeros()
  end
  for _, opening in ipairs(ledger.openings) do
    local row = opening.period == 'carry' and ledger.carry or ledger.base[opening.period]
    if not row then
      return reply('conflict')
    end
    book(row, opening.environment, opening.amount)
  end
  ledger.openings = nil
  return save('activated')
end
if action == 'pause' then
  if ledger.paused then
    return reply('duplicate')
  end
  ledger.paused = true
  return save('paused')
end
local live = ledger.start and now >= ledger.start and now < ledger.finish
if action == 'preflight' then
  if not live or ledger.paused then
    return unavailable()
  end
  return reply('ready')
end
if action == 'resume' then
  if not live or ledger.incident then
    return unavailable()
  end
  if not ledger.paused then
    return reply('duplicate')
  end
  ledger.paused = false
  return save('resumed')
end
local function floating(receipt)
  return receipt.state == 'HELD' or receipt.state == 'RESERVED'
end
local function bookDispatch(rows, receipt)
  book(rows[receipt.day], receipt.env, receipt.amount)
  book(rows[receipt.month], receipt.env, receipt.amount)
  book(rows.pilot, receipt.env, receipt.amount)
end
local function balances()
  local rows = cjson.decode(cjson.encode(ledger.base))
  local outstanding = ledger.carry and cjson.decode(cjson.encode(ledger.carry)) or fourZeros()
  local holds = { all = 0, production = 0, preview = 0, development = 0 }
  local counts, n = {}, 0
  for _, receipt in pairs(ledger.receipts) do
    n = n + 1
    counts[receipt.state] = (counts[receipt.state] or 0) + 1
    if floating(receipt) then
      book(outstanding, receipt.env, receipt.amount)
      if receipt.kind == 'final' then
        holds.all = holds.all + 1
        holds[receipt.env] = holds[receipt.env] + 1
      end
    elseif receipt.state ~= 'RELEASED' then
      assert(receipt.state == 'DISPATCHED' or receipt.state == 'UNCERTAIN' or receipt.state == 'SETTLED')
      bookDispatch(rows, receipt)
    end
  end
  assert(n == ledger.count)
  return rows, outstanding, holds, counts
end
if action == 'inspect' then
  local rows, outstanding, holds, counts = balances()
  return reply('inspected', {
    data = {
      now = now,
      started = ledger.start,
      ends = ledger.finish,
      paused = ledger.paused,
      incident = ledger.incident,
      checkpoint = string.sub(sealed, 1, 40),
      fixed = rows,
      floating = outstanding,
      activeFinals = holds,
      states = counts,
      count = ledger.count,
      day = day,
      month = month,
    },
  })
end
local function room(env, amount, newFinal, slots)
  if ledger.count + slots > ledger.config.maxReceipts then
    return false
  end
  local rows, outstanding, holds = balances()
  for _, scope in ipairs({ 'all', env }) do
    local limits = ledger.config.limits[scope]
    if newFinal and holds[scope] + 1 > limits.maxActiveFinals then
      return false
    end
    local proposed = plus(outstanding[scope], amount)
    if above(add(rows.pilot[scope][3], proposed[3]), limits.pilotMicroUsd) then
      return false
    end
    -- Floating work has first claim on every reachable window, including
    -- pre-seeded future windows. Conversion can therefore stay cost-neutral.
    for period, row in pairs(rows) do
      if (#period == 10 and period >= day) or (#period == 7 and period >= month) then
        local cap = #period == 10 and limits.day or limits.month
        if exceeds(plus(row[scope], proposed), cap) then
          return false
        end
      end
    end
  end
  return true
end
if action == 'recover' then
  if
    not live
    or not ledger.paused
    or not ledger.incident
    or request.checkpoint ~= string.sub(sealed, 1, 40)
  then
    return reply('conflict')
  end
  for _, item in pairs(ledger.receipts) do
    if item.state == 'DISPATCHED' or item.state == 'UNCERTAIN' then
      return unavailable()
    end
  end
  for _, env in ipairs({ 'production', 'preview', 'development' }) do
    if not room(env, zero(), false, 0) then
      return unavailable()
    end
  end
  ledger.incident, ledger.reviewed = false, request.evidence
  return save('recovered')
end

local env, id = request.environment, request.id
if env and env ~= 'preview' and env ~= 'production' and env ~= 'development' then
  return unavailable()
end
if action == 'admit' or action == 'prepareFinal' or action == 'settle' then
  if not validAmount(request.amount, action ~= 'settle') or request.amount[1] ~= '1' then
    return unavailable()
  end
  if
    action == 'admit'
    and request.kind == 'first'
    and (not validAmount(request.finalAmount, true) or request.finalAmount[1] ~= '1')
  then
    return unavailable()
  end
end
local receipt = id and ledger.receipts[id]
local function sameEnvironment(receipt)
  return receipt and receipt.env == env
end
local function currentFinal(sid)
  local f = ledger.receipts[sid]
  if sameEnvironment(f) and f.kind == 'final' and f.state == 'HELD' and now < f.expires then
    return f
  end
end
local function newReceipt(kind, state, amount, quote, session, expires)
  return {
    kind = kind,
    state = state,
    env = env,
    amount = amount,
    quote = quote,
    session = session,
    expires = expires,
    created = now,
    fingerprint = request.fingerprint,
  }
end
local function privilegedReceipt()
  return {
    id = id,
    environment = receipt.env,
    generation = binding.generation,
    pilotId = binding.pilotId,
    policyVersion = binding.policyVersion,
    reservation = receipt.quote,
    utcDay = receipt.day,
    utcMonth = receipt.month,
  }
end
local function pendingDecision(session)
  for _, item in pairs(ledger.receipts) do
    if
      item.session == session
      and item.kind ~= 'final'
      and item.state ~= 'SETTLED'
      and item.state ~= 'RELEASED'
    then
      return true
    end
  end
  return false
end
if action == 'lookup' then
  if not sameEnvironment(receipt) then
    return reply('stale')
  end
  return reply('found', { state = receipt.state, receipt = receipt.day and privilegedReceipt() or nil })
end
if action == 'admit' then
  if not live or ledger.paused then
    return unavailable()
  end
  if receipt then
    if
      not sameEnvironment(receipt)
      or receipt.kind ~= request.kind
      or receipt.fingerprint ~= request.fingerprint
      or receipt.session ~= request.session
      or receipt.quote ~= request.quote
    then
      return reply('conflict')
    end
    return reply('duplicate', { state = receipt.state })
  end
  local first = request.kind == 'first'
  -- Id-less legacy POSTs coalesce across UTC dates and remain fenced while unresolved.
  if request.series then
    for _, prior in pairs(ledger.receipts) do
      if
        prior.env == env
        and prior.series == request.series
        and (not prior.terminal or now < prior.terminal + DAY)
      then
        return reply('duplicate', { state = prior.state })
      end
    end
  end
  if first and (id == request.session or ledger.receipts[request.session]) then
    return reply('conflict')
  end
  if request.kind == 'decision' then
    local f = currentFinal(request.session)
    if not f then
      return reply('stale')
    end
    if pendingDecision(request.session) then
      return reply('conflict')
    end
    if ledger.count + 1 > ledger.config.maxReceipts then
      return unavailable()
    end
    if f.decisions >= 4 then
      return reply('denied', { next = 'finalize_with_unknowns' })
    end
  end
  local need = request.amount
  -- A new intake can reclaim abandoned, provably undispatched work without an
  -- operator scheduler. Rejections discard these in-memory changes as usual.
  if first or request.kind == 'direct' then
    for _, item in pairs(ledger.receipts) do
      if floating(item) and now >= item.expires then
        item.state, item.terminal = 'RELEASED', now
      end
    end
  end
  if first then
    need = plus(need, request.finalAmount)
  end
  if not room(env, need, first, first and 2 or 1) then
    if request.kind == 'decision' then
      return reply('denied', { next = 'finalize_with_unknowns' })
    end
    return reply('denied')
  end
  local expires = now + SESSION
  if request.kind == 'decision' then
    expires = ledger.receipts[request.session].expires
  end
  ledger.receipts[id] =
    newReceipt(request.kind, 'RESERVED', request.amount, request.quote, request.session, expires)
  ledger.receipts[id].series = request.series
  ledger.count = ledger.count + 1
  if first then
    ledger.receipts[request.session] =
      newReceipt('final', 'HELD', request.finalAmount, nil, request.session, expires)
    ledger.receipts[request.session].decisions = 1
    ledger.count = ledger.count + 1
  elseif request.kind == 'decision' then
    ledger.receipts[request.session].decisions = ledger.receipts[request.session].decisions + 1
  end
  return save('reserved')
end
if action == 'prepareFinal' then
  if not live or ledger.paused then
    return unavailable()
  end
  if not sameEnvironment(receipt) or receipt.kind ~= 'final' or now >= receipt.expires then
    return reply('stale')
  end
  if receipt.state ~= 'HELD' then
    if receipt.fingerprint == request.fingerprint and receipt.quote == request.quote then
      return reply('duplicate', { state = receipt.state })
    end
    return reply('conflict')
  end
  if pendingDecision(id) then
    return reply('conflict')
  end
  if exceeds(request.amount, receipt.amount) or exceeds(receipt.amount, request.amount) then
    return reply('conflict')
  end
  receipt.state, receipt.quote, receipt.fingerprint = 'RESERVED', request.quote, request.fingerprint
  return save('reserved')
end
if action == 'claim' then
  if not live or ledger.paused then
    return unavailable()
  end
  if not sameEnvironment(receipt) or receipt.fingerprint ~= request.fingerprint then
    return reply('conflict')
  end
  if receipt.state ~= 'RESERVED' then
    return reply('duplicate', { state = receipt.state })
  end
  if now >= receipt.expires then
    return reply('stale')
  end
  if (receipt.kind == 'decision' or receipt.kind == 'first') and not currentFinal(receipt.session) then
    return reply('stale')
  end
  receipt.state, receipt.day, receipt.month = 'DISPATCHED', day, month
  return save('granted', { receipt = privilegedReceipt(), fingerprint = receipt.fingerprint })
end

if action == 'cancel' or action == 'reap' then
  if action == 'cancel' and not sameEnvironment(receipt) then
    return reply('stale')
  end
  local count = 0
  for keyId, item in pairs(ledger.receipts) do
    local matches = action == 'cancel'
      and item.env == env
      and (keyId == id or (receipt.kind == 'final' and item.session == id))
    if floating(item) and (matches or (action == 'reap' and now >= item.expires and count < request.limit)) then
      item.state, item.terminal = 'RELEASED', now
      count = count + 1
    end
  end
  if count == 0 then
    return reply('released', { count = 0 })
  end
  return save('released', { count = count })
end
if action == 'uncertain' or action == 'settle' then
  if
    not sameEnvironment(receipt)
    or receipt.quote ~= request.quote
    or receipt.day ~= request.day
    or receipt.month ~= request.month
  then
    return reply('conflict')
  end
  if action == 'uncertain' then
    if receipt.state == 'UNCERTAIN' or receipt.state == 'SETTLED' then
      return reply('duplicate', { state = receipt.state })
    end
    if receipt.state ~= 'DISPATCHED' then
      return reply('conflict')
    end
    receipt.state, ledger.incident, ledger.paused = 'UNCERTAIN', true, true
    return save('uncertain')
  end
  if receipt.outcome == request.outcome then
    return reply('duplicate', { state = receipt.state })
  end
  if receipt.state == 'SETTLED' then
    -- Conflicting evidence cannot release previously booked usage. Preserve
    -- the larger observed dimensions while the owner investigates.
    receipt.amount = {
      receipt.amount[1],
      maximum(receipt.amount[2], request.amount[2]),
      maximum(receipt.amount[3], request.amount[3]),
    }
    ledger.incident, ledger.paused = true, true
    return save('conflict')
  end
  if receipt.state ~= 'DISPATCHED' and receipt.state ~= 'UNCERTAIN' then
    return reply('conflict')
  end
  if request.hold then
    receipt.amount = {
      receipt.amount[1],
      maximum(receipt.amount[2], request.amount[2]),
      maximum(receipt.amount[3], request.amount[3]),
    }
    receipt.state = 'UNCERTAIN'
  else
    if exceeds(request.amount, receipt.amount) then
      request.pause = true
    end
    receipt.state, receipt.terminal, receipt.amount = 'SETTLED', now, request.amount
  end
  receipt.outcome = request.outcome
  if request.hold or request.pause then
    ledger.incident, ledger.paused = true, true
  end
  return save('applied')
end
if action == 'prune' then
  local count = 0
  if ledger.finish and now >= ledger.finish + ledger.config.retentionDays * DAY then
    for op, item in pairs(ledger.receipts) do
      if count >= request.limit then
        break
      end
      if item.terminal and now >= item.terminal + ledger.config.retentionDays * DAY then
        if item.state == 'SETTLED' then
          bookDispatch(ledger.base, item)
        else
          assert(item.state == 'RELEASED')
        end
        ledger.receipts[op] = nil
        count = count + 1
      end
    end
  end
  if count == 0 then
    return reply('pruned', { count = 0 })
  end
  ledger.count = ledger.count - count
  return save('pruned', { count = count })
end
return unavailable()
