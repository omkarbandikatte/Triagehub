'use strict';

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');
const env = require('../config/env');

function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

/**
 * Creates an account. The very first account becomes an admin so a fresh
 * install can be administered; every later sign-up is a regular member.
 */
async function register({ name, email, password }) {
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with that email already exists');
  }

  const isFirstUser = (await User.estimatedDocumentCount()) === 0;
  const user = await User.create({
    name,
    email,
    password,
    role: isFirstUser ? ROLES.ADMIN : ROLES.MEMBER,
  });

  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');

  // Same message for "no such user" and "wrong password", so the endpoint
  // can't be used to discover which emails have accounts.
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  return { user, token: signToken(user) };
}

module.exports = { register, login, signToken };
