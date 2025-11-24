// test/BD/pago.test.js

process.env.STRIPE_SECRET_KEY = 'sk_test_BD';

//Mockear stripe 
jest.mock('stripe', () => {
  const stripeMock = {
    checkout: { sessions: {} },
    paymentIntents: { search: jest.fn() },
    refunds: { create: jest.fn() },
  };
  return jest.fn(() => stripeMock);
});

const stripe = require('stripe');
const stripeClient = stripe();


const request = require('supertest');
const { ObjectId } = require('mongodb');
const { init, close } = require('./setup');
const comprasModel = require('../../src/Model/comprasModel');
const clasesModel = require('../../src/Model/clasesModel');
const cursosModel = require('../../src/Model/cursosModel');
const usuarioModel = require('../../src/Model/userModel');

let app, db;
beforeAll(async () => {
  ({ app, db } = await init());
});

afterAll(async () => {
  await db.collection('Compra').deleteMany({});
   await close();
});

const mockStripe = stripe();

describe('POST /api/pago/crear-checkout', () => {
    it('200 → devuelve url de checkout', async () => {
      const fakeSession = { url: 'https://fake.checkout/session' };
      stripeClient.checkout.sessions.create = jest.fn().mockResolvedValue(fakeSession);

      const productos = [
        { _id: new ObjectId(), Nombre: 'Clase 1', Precio: 10 },
      ];
      const res = await request(app)
        .post('/api/pago/crear-checkout')
        .send({ usuarioId: new ObjectId(), productos, moneda: 'eur' })
        .expect(200)
        .expect('Content-Type', /json/);

    expect(res.body).toEqual({ url: fakeSession.url });
    expect(stripeClient.checkout.sessions.create).toHaveBeenCalledWith({
      payment_method_types: ['card'],
      line_items: expect.any(Array),
      mode: 'payment',
      success_url: expect.stringContaining('success?compraId='),
      cancel_url: expect.stringContaining('/pago/error'),
      metadata: expect.objectContaining({
        usuarioId: expect.any(String),
        contenidos: expect.any(String),
      }),
      payment_intent_data: expect.objectContaining({
        metadata: expect.objectContaining({ compraId: expect.any(String) })
      }),
    });
    });

    it('500 → error de Stripe', async () => {
      stripeClient.checkout.sessions.create = jest.fn().mockRejectedValue(new Error());
      await request(app)
        .post('/api/pago/crear-checkout')
        .send({ usuarioId: 'foo', productos: [], moneda: 'eur' })
        .expect(500, { error: 'No se pudo crear la sesión.' });
    });
});

describe('POST /api/pago/crear-subscripcion', () => {
    it('200 → devuelve url de subscripción', async () => {
        const fakeSession = { url: 'https://fake.checkout/subs' };
        stripeClient.checkout.sessions.create = jest.fn().mockResolvedValue(fakeSession);

        const res = await request(app)
        .post('/api/pago/crear-subscripcion')
        .send({ usuarioId: new ObjectId(), moneda: 'usd' })
        .expect(200)
        .expect('Content-Type', /json/);

        expect(res.body).toEqual({ url: fakeSession.url });
        expect(stripeClient.checkout.sessions.create).toHaveBeenCalledWith({
            payment_method_types: ['card'],
            line_items: expect.any(Array),
            mode: 'subscription',
            success_url: expect.stringContaining('SubscripcionSuccess?subscripcionId='),
            cancel_url: expect.stringContaining('CancelarPagoSubscripcion'),
            metadata: expect.objectContaining({
                usuarioId: expect.any(String),
                subscripcionId: expect.any(String),
            }),
        });
    });

    it('400 → falta usuarioId', async () => {
        await request(app)
        .post('/api/pago/crear-subscripcion')
        .send({})
        .expect(400, { error: 'Falta usuarioId en el body.' });
    });
});

describe('POST /api/pago/finalizar/:session_id/:compraId', () => {
    const session_id = 'sess_abc';
    const compraId = new ObjectId();

    beforeEach(() => {
        stripeClient.checkout.sessions.retrieve = jest.fn().mockResolvedValue({
            payment_status: 'paid',
            metadata: {
                usuarioId: new ObjectId().toString(),
                contenidos: JSON.stringify([new ObjectId().toString()]),
            },
            amount_total: 5000,
        });
    });

    it('200 → finaliza compra nueva', async () => {
        const contenidoId = new ObjectId();
        jest.spyOn(comprasModel, 'getCompraById').mockResolvedValue({ _id: compraId, Id_Contenido: [contenidoId] });

        const res = await request(app)
            .post(`/api/pago/finalizar/${session_id}/${compraId.toString()}`)
            .expect(200)
            .expect('Content-Type', /json/);

        expect(res.body).toHaveProperty('estado', 'completado');
        expect(res.body).toHaveProperty('compraId', compraId.toString());
        expect(Array.isArray(res.body.productos)).toBe(true);
        expect(res.body.productos).toHaveLength(1);
    });

    it('400 → pago no completado', async () => {
        stripeClient.checkout.sessions.retrieve = jest.fn().mockResolvedValue({ payment_status: 'unpaid' });
        await request(app)
            .post(`/api/pago/finalizar/${session_id}/${compraId.toString()}`)
            .expect(400, { error: 'Pago no completado' });
    });

    it('500 → error interno', async () => {
        stripeClient.checkout.sessions.retrieve = jest.fn().mockRejectedValue(new Error());
        await request(app)
            .post(`/api/pago/finalizar/${session_id}/${compraId.toString()}`)
            .expect(500, { error: 'No se pudo finalizar la compra.' });
    });
});
