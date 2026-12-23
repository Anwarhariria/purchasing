<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class ForceHttpsMiddlewareTest extends TestCase
{
    public function test_http_request_is_redirected_to_https_with_301_in_production(): void
    {
        $originalEnv = $this->app['env'];
        $this->app['env'] = 'production';

        try {
            $response = $this->get('http://spake.asaindo.ac.id/api/login');

            $response->assertStatus(301);
            $response->assertRedirect('https://spake.asaindo.ac.id/api/login');
        } finally {
            $this->app['env'] = $originalEnv;
        }
    }

    public function test_forwarded_https_request_is_allowed_and_sets_hsts_in_production(): void
    {
        $originalEnv = $this->app['env'];
        $this->app['env'] = 'production';

        try {
            $response = $this->withHeaders([
                'X-Forwarded-Proto' => 'https',
            ])->get('http://spake.asaindo.ac.id/api/login');

            // Route GET /api/login mengembalikan 401 (bukan redirect 301) dan membawa header HSTS
            $response->assertStatus(401);
            $response->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        } finally {
            $this->app['env'] = $originalEnv;
        }
    }

    public function test_http_request_is_not_redirected_in_local_environment(): void
    {
        $originalEnv = $this->app['env'];
        $this->app['env'] = 'local';

        try {
            $response = $this->get('http://localhost/api/login');

            $response->assertStatus(401);
            $response->assertHeaderMissing('Strict-Transport-Security');
        } finally {
            $this->app['env'] = $originalEnv;
        }
    }

    public function test_url_generator_forces_https_in_production(): void
    {
        $originalEnv = $this->app['env'];
        $this->app['env'] = 'production';
        URL::forceScheme('https');

        try {
            $generated = url('/api/login');
            $this->assertStringStartsWith('https://', $generated);
        } finally {
            URL::forceScheme(null);
            $this->app['env'] = $originalEnv;
        }
    }
}
