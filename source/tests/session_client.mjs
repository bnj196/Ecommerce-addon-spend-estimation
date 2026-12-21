import assert from 'node:assert/strict'
import { fetchCart, updateCartQty, loginUser, createOrder } from '../frontend/src/lib/apiClient.js'

let token = 'A'
globalThis.localStorage = {
  getItem: () => token,
  removeItem: () => { token = '' },
}
globalThis.window = new EventTarget()
let reset = 0
window.addEventListener('nc-session-change', () => reset++)
const calls = []
globalThis.fetch = async (url, options) => {
  calls.push({ url, ...options })
  return new Response('{}')
}
await fetchCart(10)
await updateCartQty(10, 'ABC', 0)
await createOrder({ customerId: 10 })
await loginUser({ username: 'test', password: 'test' })
assert.ok(calls.slice(0, 3).every(c => c.headers.Authorization === 'Bearer A'))
assert.equal(calls[1].method, 'PATCH')
assert.equal(JSON.parse(calls[1].body).quantity, 0)
assert.equal(calls[3].headers.Authorization, undefined)

let finish
globalThis.fetch = () => new Promise(resolve => { finish = resolve })
const old = fetchCart(10)
token = 'B'
finish(new Response('{}', { status: 401 }))
await assert.rejects(old)
assert.equal(token, 'B')
assert.equal(reset, 0)
globalThis.fetch = async () => new Response('{}', { status: 503 })
await assert.rejects(fetchCart(20))
assert.equal(token, 'B')
globalThis.fetch = async () => new Response('{}', { status: 401 })
await assert.rejects(fetchCart(20))
assert.equal(token, '')
assert.equal(reset, 1)
console.log('Client session OK')
