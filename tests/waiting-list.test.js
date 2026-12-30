import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

test('không cho vào danh sách chờ khi phòng đang trống', async () => {
  const response = await app.api('/api/waitlist', 'POST', {
    roomId: 1,
    owner: 'Hà',
    title: 'Họp trống',
    date: '2099-07-01',
    startTime: '09:00',
    endTime: '10:00',
  });
  assert.equal(response.status, 409);
});

test('xếp hàng chờ theo thứ tự FIFO và tự chuyển lượt khi lịch đang đặt bị hủy', async () => {
  assert.equal((await app.book({roomId: 1, owner: 'An', title: 'Lịch gốc', date: '2099-07-02'})).status, 201);

  const w1 = await app.api('/api/waitlist', 'POST', {
    roomId: 1, owner: 'Bình', title: 'Chờ 1', date: '2099-07-02', startTime: '09:00', endTime: '10:00',
  });
  assert.equal(w1.status, 201);
  assert.equal(w1.body.item.status, 'waiting');

  const w2 = await app.api('/api/waitlist', 'POST', {
    roomId: 1, owner: 'Nam', title: 'Chờ 2', date: '2099-07-02', startTime: '09:00', endTime: '10:00',
  });
  assert.equal(w2.status, 201);

  const listBefore = (await app.api('/api/waitlist?roomId=1&date=2099-07-02')).body;
  assert.equal(listBefore[0].owner, 'Bình');
  assert.equal(listBefore[0].position, 1);
  assert.equal(listBefore[1].owner, 'Nam');
  assert.equal(listBefore[1].position, 2);

  const original = (await app.listBookings()).find((b) => b.title === 'Lịch gốc');
  const cancelRes = await app.api(`/api/bookings/${original.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(cancelRes.status, 200);
  assert.deepEqual(cancelRes.body.promotedWaitlistIds, [w1.body.item.id]);

  const bookingsAfter = await app.listBookings();
  const oldRow = bookingsAfter.find((b) => b.id === original.id);
  assert.equal(oldRow.status, 'cancelled');

  const promotedBooking = bookingsAfter.find((b) => b.title === 'Chờ 1' && b.owner === 'Bình');
  assert.ok(promotedBooking);
  assert.equal(promotedBooking.status, 'booked');

  const listAfter = (await app.api('/api/waitlist?roomId=1&date=2099-07-02')).body;
  assert.equal(listAfter.find((w) => w.id === w1.body.item.id).status, 'promoted');
  assert.equal(listAfter.find((w) => w.id === w2.body.item.id).status, 'waiting');
  assert.equal(listAfter.find((w) => w.id === w2.body.item.id).position, 1);
});

test('không bao giờ chuyển lượt nếu còn lịch Đã đặt khác chồng giờ', async () => {
  assert.equal((await app.book({
    roomId: 2, owner: 'An', title: 'Ca sáng 1', date: '2099-07-03', startTime: '09:00', endTime: '10:00',
  })).status, 201);
  assert.equal((await app.book({
    roomId: 2, owner: 'Hà', title: 'Ca sáng 2', date: '2099-07-03', startTime: '10:00', endTime: '11:00',
  })).status, 201);

  const wLong = await app.api('/api/waitlist', 'POST', {
    roomId: 2, owner: 'Nam', title: 'Họp dài 2 tiếng', date: '2099-07-03', startTime: '09:00', endTime: '11:00',
  });
  assert.equal(wLong.status, 201);

  const ca1 = (await app.listBookings()).find((b) => b.title === 'Ca sáng 1');
  const cancelRes = await app.api(`/api/bookings/${ca1.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(cancelRes.status, 200);
  assert.deepEqual(cancelRes.body.promotedWaitlistIds, []);

  const bookingsAfter = await app.listBookings();
  const activeOnDay = bookingsAfter.filter((b) => b.roomId === 2 && b.date === '2099-07-03' && b.status === 'booked');
  assert.equal(activeOnDay.length, 1);
  assert.equal(activeOnDay[0].title, 'Ca sáng 2');

  const waitlistAfter = (await app.api('/api/waitlist?roomId=2&date=2099-07-03')).body;
  assert.equal(waitlistAfter[0].status, 'waiting');
});

test('rời hàng chờ giữ lịch sử và không được tự động đặt khi có người hủy', async () => {
  assert.equal((await app.book({
    roomId: 3, owner: 'An', title: 'Giữ phòng Mai', date: '2099-07-04', startTime: '14:00', endTime: '15:00',
  })).status, 201);

  const w1 = await app.api('/api/waitlist', 'POST', {
    roomId: 3, owner: 'Nam', title: 'Nam bỏ chờ', date: '2099-07-04', startTime: '14:00', endTime: '15:00',
  });
  const w2 = await app.api('/api/waitlist', 'POST', {
    roomId: 3, owner: 'Bình', title: 'Bình nhận lượt', date: '2099-07-04', startTime: '14:00', endTime: '15:00',
  });

  const leaveRes = await app.api(`/api/waitlist/${w1.body.item.id}/leave`, 'PATCH');
  assert.equal(leaveRes.status, 200);
  assert.equal(leaveRes.body.status, 'left');

  const original = (await app.listBookings()).find((b) => b.title === 'Giữ phòng Mai');
  const cancelRes = await app.api(`/api/bookings/${original.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(cancelRes.status, 200);
  assert.deepEqual(cancelRes.body.promotedWaitlistIds, [w2.body.item.id]);

  const bookingsAfter = await app.listBookings();
  assert.equal(bookingsAfter.some((b) => b.title === 'Nam bỏ chờ'), false);
  assert.equal(bookingsAfter.some((b) => b.title === 'Bình nhận lượt' && b.status === 'booked'), true);

  const waitlistAfter = (await app.api('/api/waitlist?roomId=3&date=2099-07-04')).body;
  assert.equal(waitlistAfter.find((w) => w.id === w1.body.item.id).status, 'left');
});
