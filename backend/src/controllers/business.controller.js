// src/controllers/business.controller.js - the business profile of a business user.
import HttpError from '../utils/HttpError.js';
import { requiredString, optionalString } from '../utils/validate.js';
import { createBusiness, findBusinessByUserId } from '../models/business.model.js';


// MySQL BOOLEAN comes back as 0/1; the API contract promises true/false.
function toBusiness(row) {
  return {
    business_id: row.business_id,
    business_name: row.business_name,
    city: row.city,
    phone: row.phone,
    verified: Boolean(row.verified),
  };
}

export async function createBusinessProfile(req, res) {
  const body = req.body || {};
  const businessName = requiredString(body.business_name, 'business_name', 150);
  const city = requiredString(body.city, 'city', 100);
  const phone = optionalString(body.phone, 'phone', 20);

  try {
    await createBusiness({ userId: req.user.userId, businessName, city, phone });
  } catch (error) {
    // BUSINESS.user_id is UNIQUE: a second profile for the same user is refused.
    if (error.code === 'ER_DUP_ENTRY') {
      throw new HttpError(409, 'Business profile already exists');
    }
    throw error;
  }

  // Read the row back so the response shows what is really stored.
  const business = await findBusinessByUserId(req.user.userId);
  res.status(201).json({ business: toBusiness(business) });
}

export async function getMyBusiness(req, res) {
  const business = await findBusinessByUserId(req.user.userId);
  if (!business) {
    throw new HttpError(404, 'You have not created a business profile yet');
  }
  res.json({ business: toBusiness(business) });
}
