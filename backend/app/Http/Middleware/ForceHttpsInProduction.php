<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ForceHttpsInProduction
{
    /**
     * Mengalihkan HTTP ke HTTPS (301) dan menambahkan header HSTS hanya pada environment production.
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (!app()->environment('production')) {
            return $next($request);
        }

        $forwardedProtoHeader = (string) $request->headers->get('X-Forwarded-Proto', '');
        $firstProto = strtolower(trim(explode(',', $forwardedProtoHeader)[0] ?? ''));
        $isHttps = $request->isSecure() || $firstProto === 'https';

        if (!$isHttps) {
            $httpsUrl = 'https://' . $request->getHttpHost() . $request->getRequestUri();

            return redirect()->away($httpsUrl, 301);
        }

        $response = $next($request);
        $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

        return $response;
    }
}
