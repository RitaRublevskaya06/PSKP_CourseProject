# ZooHotel REST API (role-based)

## Public / Guest

- `GET /api/health`
- `GET /api/public/hotel-info`
- `GET /api/public/rooms`
- `GET /api/public/services`
- `POST /api/auth/register`
- `POST /api/auth/login`

## Authorized

- `GET /api/auth/me`

## Client

- `PUT /api/client/profile`
- `GET /api/client/pets`
- `POST /api/client/pets`
- `PUT /api/client/pets/:petId`
- `DELETE /api/client/pets/:petId`
- `POST /api/client/bookings/search`
- `POST /api/client/bookings`
- `GET /api/client/bookings`
- `PATCH /api/client/bookings/:bookingId/cancel`
- `POST /api/client/reviews`
- `GET /api/client/cameras/live`

## Employee/Admin

- `GET /api/staff/current-guests`
- `GET /api/staff/pets/:petId`
- `POST /api/staff/care-records`
- `POST /api/staff/bookings/:bookingId/check-in`
- `POST /api/staff/bookings/:bookingId/check-out`
- `PUT /api/staff/bookings/:bookingId/paid`
- `PUT /api/staff/cameras/:roomId`

## Admin

- `GET /api/admin/rooms`
- `POST /api/admin/rooms`
- `PUT /api/admin/rooms/:roomId`
- `DELETE /api/admin/rooms/:roomId`
- `GET /api/admin/services`
- `POST /api/admin/services`
- `PUT /api/admin/services/:serviceId`
- `DELETE /api/admin/services/:serviceId`
- `POST /api/admin/bookings/:bookingId/confirm`
- `POST /api/admin/bookings/:bookingId/reject`
- `GET /api/admin/bookings/calendar`
- `GET /api/admin/unfulfilled-demand/stats`
- `GET /api/admin/users`
