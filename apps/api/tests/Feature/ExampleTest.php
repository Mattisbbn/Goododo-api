<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $this->get('/api/health')->assertOk()->assertExactJson(['status' => 'ok']);
        $this->get('/api/sleep-sessions')->assertOk()->assertJsonStructure(['data']);
    }
}
