export type OccupancyType = 'solo' | 'couple' | 'triple' | 'quad';
export type TripStatus = 'draft' | 'published' | 'archived';
export type DepartureStatus = 'scheduled' | 'open' | 'closed' | 'completed' | 'cancelled';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired' | 'completed';
export type PaymentKind = 'advance' | 'balance' | 'full';
export type PaymentStatus = 'initiated' | 'captured' | 'failed';
export type RefundStatus = 'pending' | 'processed' | 'failed';
export type DiscountType = 'percent' | 'flat';
export type AdminRole = 'super_admin' | 'trip_manager' | 'support';
export type MediaKind = 'image' | 'video';
export type GenderType = 'male' | 'female' | 'other';
export type IdTypeKind = 'aadhaar' | 'passport' | 'driving_license' | 'voter_id' | 'pan' | 'other';
export type TripDifficulty = 'easy' | 'moderate' | 'challenging';

export interface Profile {
  id: string;
  phone: string | null;
  full_name: string | null;
  email: string | null;
  email_verified: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface AdminUser {
  id: string;
  name: string;
  role: AdminRole;
  created_at: string;
}

export interface Destination {
  id: string;
  name: string;
  state: string | null;
  country: string;
  slug: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CancellationPolicyRule {
  id: string;
  policy_id: string;
  min_days_before: number;
  refund_percent: number;
}

export interface CancellationPolicy {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  rules?: CancellationPolicyRule[];
}

export interface CancellationPolicySnapshot {
  name: string;
  rules: Array<{
    min_days_before: number;
    refund_percent: number;
  }>;
}

export interface Captain {
  id: string;
  name: string;
  phone: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface TripMedia {
  id: string;
  trip_id: string;
  storage_path: string;
  kind: MediaKind;
  caption: string | null;
  sort_order: number;
  created_at: string;
}

export interface ItineraryDay {
  id: string;
  trip_id: string;
  day_no: number;
  title: string;
  description: string | null;
}

export interface TripInclusion {
  id: string;
  trip_id: string;
  item: string;
  is_included: boolean;
  sort_order: number;
}

export interface Trip {
  id: string;
  slug: string;
  name: string;
  destination_id: string | null;
  status: TripStatus;
  summary: string | null;
  description: string | null;
  difficulty: TripDifficulty | null;
  duration_days: number;
  tax_percent: number;
  advance_percent: number;
  balance_due_days: number;
  cancellation_policy_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  destination?: Destination | null;
  media?: TripMedia[];
  itinerary_days?: ItineraryDay[];
  inclusions?: TripInclusion[];
  cancellation_policy?: CancellationPolicy | null;
}

export interface DeparturePrice {
  id: string;
  departure_id: string;
  occupancy: OccupancyType;
  price_per_person: number;
  currency: 'INR';
  updated_at: string;
}

export interface PickupPoint {
  id: string;
  departure_id: string;
  city: string;
  location: string | null;
  pickup_time: string | null;
  sort_order: number;
}

export interface Departure {
  id: string;
  trip_id: string;
  captain_id: string | null;
  start_date: string;
  end_date: string;
  total_seats: number;
  booking_cutoff: string | null;
  status: DepartureStatus;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  captain?: Captain | null;
  prices?: DeparturePrice[];
  pickup_points?: PickupPoint[];
  seats_taken?: number;
  seats_available?: number;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string | null;
  image_path: string | null;
  discount_type: DiscountType;
  discount_value: number;
  max_discount: number | null;
  min_order_amount: number;
  valid_from: string;
  valid_until: string | null;
  total_usage_limit: number | null;
  per_user_limit: number;
  is_public: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  trip_ids?: string[];
}

export interface Booking {
  id: string;
  booking_ref: string;
  user_id: string;
  departure_id: string;
  coupon_id: string | null;
  occupancy: OccupancyType;
  seat_count: number;
  unit_price: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  advance_amount: number;
  balance_due_date: string | null;
  currency: 'INR';
  cancellation_policy_snapshot: CancellationPolicySnapshot | null;
  terms_accepted_at: string;
  status: BookingStatus;
  hold_expires_at: string | null;
  confirmed_at: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingStatusHistory {
  id: string;
  booking_id: string;
  from_status: BookingStatus | null;
  to_status: BookingStatus;
  changed_by: string | null;
  created_at: string;
}

export interface Traveler {
  id: string;
  booking_id: string;
  full_name: string;
  age: number;
  gender: GenderType;
  phone: string | null;
  id_type: IdTypeKind;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  medical_notes: string | null;
  is_lead: boolean;
  created_at: string;
}

export interface Payment {
  id: string;
  booking_id: string;
  kind: PaymentKind;
  amount: number;
  currency: 'INR';
  gateway: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  status: PaymentStatus;
  failure_reason: string | null;
  paid_at: string | null;
  raw_payload: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface Refund {
  id: string;
  payment_id: string;
  booking_id: string;
  amount: number;
  reason: string | null;
  status: RefundStatus;
  gateway_refund_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoryMedia {
  id: string;
  story_id: string;
  storage_path: string;
  kind: MediaKind;
  sort_order: number;
}

export interface Story {
  id: string;
  departure_id: string;
  title: string | null;
  details: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  media?: StoryMedia[];
  departure?: Departure | null;
  trip?: Trip | null;
}

export interface Review {
  id: string;
  booking_id: string;
  rating: number;
  comment: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  reviewer_name?: string;
  trip_name?: string;
  trip_slug?: string;
}

export interface WishlistItem {
  user_id: string;
  trip_id: string;
  created_at: string;
}

export interface BookingPaymentSummary {
  booking_id: string;
  total_amount: number;
  amount_paid: number;
  amount_refunded: number;
  amount_due: number;
}

export interface AuditLog {
  id: number;
  table_name: string;
  row_id: string | null;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_by: string | null;
  changed_at: string;
}

export interface EnrichedBooking extends Booking {
  departure?: Departure;
  trip?: Trip;
  travelers?: Traveler[];
  payments?: Payment[];
  refunds?: Refund[];
  payment_summary?: BookingPaymentSummary;
  status_history?: BookingStatusHistory[];
  review?: Review | null;
}
