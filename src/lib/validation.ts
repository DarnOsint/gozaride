import { z } from "zod";

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

const optionalEmail = z.string().trim().toLowerCase().email().max(254).optional();

const optionalPhone = z
  .string()
  .trim()
  .min(6)
  .max(20)
  .regex(/^\+?[0-9 ()-]+$/, "Phone may contain digits, spaces, + and brackets only")
  .optional();

export const signUpSchema = z
  .object({
    email: optionalEmail,
    password: z.string().min(8).max(200),
    full_name: z.string().trim().min(2).max(100),
    phone: optionalPhone,
    // Admins cannot self-register. An existing admin must create them.
    role: z.enum(["customer", "rider", "restaurant"]),
    restaurant_name: z.string().trim().min(2).max(120).optional(),
    referral_code: z.string().trim().toUpperCase().max(16).optional(),
  })
  .refine((value) => Boolean(value.email || value.phone), {
    message: "Enter an email address or a phone number",
    path: ["email"],
  });

export const restaurantProfileSchema = z.object({
  restaurant_name: z.string().trim().min(2).max(120),
  address: z.string().trim().max(300).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  is_open: z.boolean().default(true),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  price_usd: z.number().nonnegative().max(1_000_000),
  category: z.enum(["main", "side", "drink", "dessert", "other"]),
  image_url: z.string().url().max(500).optional(),
  stock_quantity: z.number().int().nonnegative().max(1_000_000).default(0),
  is_active: z.boolean().default(true),
});

export const orderSchema = z.object({
  restaurant_id: z.string().uuid(),
  items: z
    .array(z.object({ menu_item_id: z.string().uuid(), quantity: z.number().int().positive().max(100) }))
    .min(1)
    .max(50),
  delivery_address: z.string().trim().min(5).max(300),
  delivery_lat: lat,
  delivery_lng: lng,
  notes: z.string().trim().max(500).optional(),
});

export const orderStatusSchema = z.object({
  status: z.enum([
    "confirmed",
    "preparing",
    "ready_for_pickup",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ]),
  reason: z.string().trim().max(300).optional(),
});

export const signInSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(200),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
});

export const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  code: z.string().trim().min(6).max(16),
  password: z.string().min(8).max(200),
});

export const locationSchema = z.object({
  latitude: lat,
  longitude: lng,
});

export const availabilitySchema = z.object({
  is_online: z.boolean(),
  vehicle_type: z.string().trim().max(50).optional(),
  plate_number: z.string().trim().max(20).optional(),
});

export const cancelSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const ratingSchema = z
  .object({
    rider_stars: z.number().int().min(1).max(5).optional(),
    restaurant_stars: z.number().int().min(1).max(5).optional(),
    comment: z.string().trim().max(500).optional(),
    tip_usd: z.number().nonnegative().max(1000).optional().default(0),
  })
  .refine((v) => v.rider_stars || v.restaurant_stars || v.tip_usd, {
    message: "Choose a rating or a tip",
  });

export const rateSchema = z.object({
  ssp_per_usd: z.number().positive().max(1_000_000),
  note: z.string().trim().max(300).optional(),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({
    p256dh: z.string().min(1).max(500),
    auth: z.string().min(1).max(500),
  }),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  // Empty string clears the phone; omit to leave it unchanged.
  phone: z.union([optionalPhone, z.literal("")]),
  default_currency: z.enum(["usd", "ssp"]),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(200),
  new_password: z.string().min(8).max(200),
});
