<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    protected function formatNotif(Notification $n)
    {
        return [
            'id' => $n->id,
            'userId' => $n->user_id,
            'user_id' => $n->user_id,
            'title' => $n->title,
            'desc' => $n->desc,
            'time' => $n->time,
            'targetRole' => $n->target_role,
            'target_role' => $n->target_role,
            'requestId' => $n->request_id,
            'request_id' => $n->request_id,
            'read' => (bool)$n->read,
            'created_at' => $n->created_at,
        ];
    }

    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['status' => 'error', 'message' => 'Unauthenticated.'], 401);
        }

        $query = Notification::orderBy('created_at', 'desc');

        // Notifikasi pribadi user + pengumuman umum untuk perannya/semua
        $query->where(function ($q) use ($user) {
            $q->where('user_id', $user->id)
              ->orWhere(function ($sub) use ($user) {
                  $sub->whereNull('user_id')
                      ->whereIn('target_role', [$user->role, 'Semua']);
              });
        });

        $notifs = $query->get()->map(fn($n) => $this->formatNotif($n));

        return response()->json([
            'status' => 'success',
            'data' => $notifs,
        ]);
    }

    /**
     * Batasi ke notifikasi milik user ini + pengumuman untuk perannya/semua (sama dengan index()).
     */
    protected function scopeForUser($query, $user)
    {
        return $query->where(function ($q) use ($user) {
            $q->where('user_id', $user->id)
              ->orWhere(function ($sub) use ($user) {
                  $sub->whereNull('user_id')
                      ->whereIn('target_role', [$user->role, 'Semua']);
              });
        });
    }

    public function markAsRead(Request $request, $id)
    {
        $user = $request->user();
        $notif = $this->scopeForUser(Notification::where('id', $id), $user)->first();

        if (!$notif) {
            return response()->json([
                'status' => 'error',
                'message' => 'Notifikasi tidak ditemukan.',
            ], 404);
        }

        $notif->read = true;
        $notif->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Notifikasi ditandai telah dibaca.',
            'data' => $this->formatNotif($notif),
        ]);
    }

    public function markAllAsRead(Request $request)
    {
        $user = $request->user();
        // Sebelumnya hanya mencocokkan target_role, sehingga notifikasi pribadi (user_id terisi, target_role kosong)
        // tidak pernah ditandai dibaca. Sekarang memakai cakupan yang sama dengan daftar notifikasi user.
        $updated = $this->scopeForUser(Notification::query(), $user)
            ->where('read', false)
            ->update(['read' => true]);

        return response()->json([
            'status' => 'success',
            'message' => 'Semua notifikasi ditandai telah dibaca.',
            'updated' => $updated,
        ]);
    }
}
