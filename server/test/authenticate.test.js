import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET =
  'test_secret_key_with_more_than_32_characters';

const { authenticate } = await import(
  '../src/middleware/authenticate.js'
);

function createResponse() {
  return {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    }
  };
}

test('should authenticate a valid JWT', () => {
  const token = jwt.sign(
    { sub: 'user-123' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const req = {
    headers: {
      authorization: `Bearer ${token}`
    }
  };

  const res = createResponse();
  let nextCalled = false;

  authenticate(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, { id: 'user-123' });
});

test('should reject a request without a token', () => {
  const req = { headers: {} };
  const res = createResponse();

  authenticate(req, res, () => {
    assert.fail('next should not be called');
  });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, 'Authentication required');
});

test('should reject an invalid JWT', () => {
  const req = {
    headers: {
      authorization: 'Bearer invalid-token'
    }
  };

  const res = createResponse();

  authenticate(req, res, () => {
    assert.fail('next should not be called');
  });

  assert.equal(res.statusCode, 401);
  assert.equal(
    res.body.message,
    'Invalid or expired authentication token'
  );
});