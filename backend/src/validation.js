function validInteger(value) {
  return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

function validId(value) {
  return typeof value === "string" && /^[1-9]\d{0,9}$/.test(value) && validInteger(Number(value));
}

function validText(value) {
  return typeof value === "string" && !value.includes("\0");
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (value.startsWith("0000")) return false;

  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const hotelCalendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit"
});

function hotelToday() {
  return hotelCalendar.format(new Date());
}

function stayError(arrival, departure) {
  if (!validDate(arrival) || !validDate(departure)) {
    return "Enter valid arrival and departure dates in YYYY-MM-DD format.";
  }
  if (arrival < hotelToday()) return "Arrival date cannot be earlier than today.";
  if (departure <= arrival) return "Departure date must be later than the arrival date.";
}

function validateGuest(guest) {
  const { full_name, phone, email, identity_type, identity_number, nationality } = guest;
  const errors = {};

  if (!full_name || Array.from(full_name).length > 100) {
    errors.full_name = "Enter a full name of up to 100 characters.";
  }
  if (!phone || phone.length > 20 || !/^\+?[\d ().-]*\d[\d ().-]*$/.test(phone)) {
    errors.phone = "Enter a phone number of up to 20 characters.";
  }
  if (email && (Array.from(email).length > 255 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))) {
    errors.email = "Enter a valid email address of up to 255 characters.";
  }
  if (!["nic", "passport"].includes(identity_type)) {
    errors.identity_type = "Select NIC or Passport.";
  }
  if (!identity_number || Array.from(identity_number).length > 50) {
    errors.identity_number = "Enter an identity number of up to 50 characters.";
  } else if (identity_type === "nic" && !/^(?:\d{9}[VX]|\d{12})$/i.test(identity_number)) {
    errors.identity_number = "Enter 9 digits followed by V or X, or 12 digits.";
  } else if (identity_type === "passport" && !/^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(identity_number)) {
    errors.identity_number = "Use letters or digits, optionally separated by spaces or hyphens.";
  }
  if (nationality && Array.from(nationality).length > 100) {
    errors.nationality = "Nationality must contain at most 100 characters.";
  }

  return errors;
}

function bookingEligible({ full_name, phone, identity_type, identity_number }) {
  return Boolean(full_name?.trim() && identity_number?.trim()) &&
    !Object.keys(validateGuest({ full_name, phone, identity_type, identity_number })).length;
}

module.exports = { validInteger, validId, validText, validDate, stayError, hotelToday, validateGuest, bookingEligible };
