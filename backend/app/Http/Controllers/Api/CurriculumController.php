<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Curriculum;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CurriculumController extends Controller
{
    public function index(Request $request)
    {
        $curriculums = Curriculum::all();

        // If explicitly requested flat array
        if ($request->query('format') === 'flat') {
            return response()->json([
                'status' => 'success',
                'data' => $curriculums,
            ]);
        }

        // Default nested tree structure required by frontend:
        // { prodiName, semesters: [ { semester, courses: [ { courseName, menus: [ { id, menuName, ingredients } ] } ] } ] }
        // Setiap prodi selalu dikirim dengan Semester 1-8 (baris "penanda" tanpa course/menu tidak ditampilkan sebagai menu).
        $tree = [];
        foreach ($curriculums->groupBy('prodi') as $prodiName => $prodiItems) {
            $semNums = $prodiItems->pluck('semester')->map(fn ($n) => (int)$n)
                ->merge(range(1, 8))->unique()->sort()->values();

            $semesters = [];
            foreach ($semNums as $semNum) {
                $courses = [];
                $semItems = $prodiItems->filter(fn ($i) => (int)$i->semester === $semNum && !empty($i->course));
                foreach ($semItems->groupBy('course') as $courseName => $courseItems) {
                    $menus = [];
                    foreach ($courseItems as $item) {
                        if (empty($item->menu_name)) {
                            continue;
                        }
                        $menus[] = [
                            'id' => $item->id,
                            'menuName' => $item->menu_name,
                            'ingredients' => $item->ingredients ?? [],
                        ];
                    }
                    $courses[] = [
                        'courseName' => $courseName,
                        'menus' => $menus,
                    ];
                }
                $semesters[] = [
                    'semester' => $semNum,
                    'courses' => $courses,
                ];
            }

            $tree[] = [
                'prodiName' => $prodiName,
                'semesters' => $semesters,
            ];
        }

        return response()->json([
            'status' => 'success',
            'data' => $tree,
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user || (!$user->isKaprodi() && !$user->isSuperAdmin())) {
            return response()->json([
                'status' => 'error',
                'message' => 'Hanya Kaprodi yang berhak menambahkan standar kurikulum dan resep praktik.',
            ], 403);
        }
        $request->validate([
            'prodi' => 'required|string',
            'semester' => 'required|integer',
            'course' => 'required|string',
            'menu_name' => 'required|string',
            'ingredients' => 'required|array',
        ]);

        $curriculum = Curriculum::create([
            'prodi' => $request->prodi,
            'semester' => $request->semester,
            'course' => $request->course,
            'menu_name' => $request->menu_name,
            'ingredients' => $request->ingredients,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Resep kurikulum berhasil ditambahkan.',
            'data' => $curriculum,
        ], 201);
    }

    /**
     * PUT /api/curriculums/sync
     * Menyimpan seluruh struktur Prodi → Semester → Mata Kuliah → Menu dari halaman Master.
     * Baris yang sudah ada dipertahankan (ID tidak berubah), baris baru ditambahkan,
     * dan baris yang sudah dihapus di layar ikut dihapus dari database.
     */
    public function sync(Request $request)
    {
        $user = $request->user();
        if (!$user || (!$user->isKaprodi() && !$user->isSuperAdmin())) {
            return response()->json([
                'status' => 'error',
                'message' => 'Hanya Super Admin dan Kaprodi yang berhak mengubah kurikulum dan resep praktik.',
            ], 403);
        }

        $request->validate([
            'tree' => 'present|array',
            'tree.*.prodiName' => 'required|string|max:255',
            'tree.*.semesters' => 'array',
            'tree.*.semesters.*.semester' => 'required|integer|min:1|max:14',
            'tree.*.semesters.*.courses' => 'array',
            'tree.*.semesters.*.courses.*.courseName' => 'required|string|max:255',
            'tree.*.semesters.*.courses.*.menus' => 'array',
            'tree.*.semesters.*.courses.*.menus.*.menuName' => 'required|string|max:255',
            'tree.*.semesters.*.courses.*.menus.*.ingredients' => 'array',
        ]);

        // Ratakan pohon menjadi baris unik (prodi, semester, course, menu_name)
        $rows = [];
        foreach ($request->input('tree', []) as $prodi) {
            $prodiName = trim($prodi['prodiName']);
            $hasCourse = false;
            foreach ($prodi['semesters'] ?? [] as $sem) {
                foreach ($sem['courses'] ?? [] as $course) {
                    $hasCourse = true;
                    $courseName = trim($course['courseName']);
                    $menus = $course['menus'] ?? [];
                    if (empty($menus)) {
                        $rows[] = [$prodiName, (int)$sem['semester'], $courseName, null, null];
                    }
                    foreach ($menus as $menu) {
                        $rows[] = [$prodiName, (int)$sem['semester'], $courseName, trim($menu['menuName']), $menu['ingredients'] ?? []];
                    }
                }
            }
            if (!$hasCourse) {
                $rows[] = [$prodiName, 1, null, null, null];
            }
        }

        DB::transaction(function () use ($rows) {
            $keepIds = [];
            foreach ($rows as [$prodi, $semester, $course, $menu, $ingredients]) {
                $existing = Curriculum::where('prodi', $prodi)
                    ->where('semester', $semester)
                    ->where(fn ($q) => $course === null ? $q->whereNull('course') : $q->where('course', $course))
                    ->where(fn ($q) => $menu === null ? $q->whereNull('menu_name') : $q->where('menu_name', $menu))
                    ->whereNotIn('id', $keepIds)
                    ->first();

                if ($existing) {
                    $existing->ingredients = $ingredients;
                    $existing->save();
                    $keepIds[] = $existing->id;
                } else {
                    $keepIds[] = Curriculum::create([
                        'prodi' => $prodi,
                        'semester' => $semester,
                        'course' => $course,
                        'menu_name' => $menu,
                        'ingredients' => $ingredients,
                    ])->id;
                }
            }
            Curriculum::whereNotIn('id', $keepIds)->delete();
        });

        return $this->index(new Request());
    }
}
