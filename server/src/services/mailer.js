import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const { smtp } = env;

function fromSettings() {
  if (!smtp.host) return null;
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    // A slow mail server should not hold a request for long.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

let transport = fromSettings();

/** Tests pass a transport that keeps messages; null means email is not set up. */
export function useTransport(next) {
  transport = next;
}

export async function sendMail(message) {
  if (!transport) {
    throw new Error('Email is not set up on this server. Add the SMTP settings to server/.env.');
  }
  await transport.sendMail({ from: smtp.from, ...message });
}
