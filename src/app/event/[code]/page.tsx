            <button
              onClick={() => setStage("checkin-gps")}
              disabled={event ? (new Date() < new Date(event.checkinStartAt) || new Date() > new Date(event.checkinEndAt)) : undefined}
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700 focus:outline-none disabled:opacity-50"
              >
              {event && (new Date() < new Date(event.checkinStartAt) ? "Chưa đến giờ điểm danh vào" : new Date() > new Date(event.checkinEndAt) ? "Đã hết giờ điểm danh vào" : "Điểm danh vào")}
            </button>