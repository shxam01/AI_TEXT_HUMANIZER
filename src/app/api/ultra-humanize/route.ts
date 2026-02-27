/**
 * ============================================================================
 * ULTRA HUMANIZE API ENDPOINT
 * ============================================================================
 * 
 * POST /api/ultra-humanize
 * 
 * New endpoint using the one-shot Ultra Humanizer for complete transformation
 * 
 * ============================================================================
 */

import { NextRequest, NextResponse } from 'next/server';
import { ultraHumanize } from '@/lib/ultra-humanizer';
import { HumanizationRequest, ApiResponse, HumanizationResult } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate request
    if (!body.text || typeof body.text !== 'string') {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Text is required and must be a string'
      }, { status: 400 });
    }

    if (body.text.trim().length < 10) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Text must be at least 10 characters long'
      }, { status: 400 });
    }

    if (body.text.length > 50000) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Text must be less than 50,000 characters'
      }, { status: 400 });
    }

    const humanizationRequest: HumanizationRequest = {
      text: body.text.trim(),
      mode: body.mode || 'casual',
      intensity: body.intensity || 'heavy', // Default to heavy for best results
      preserveKeyPoints: body.preserveKeyPoints !== false,
      targetAudience: body.targetAudience || undefined,
      provider: body.provider || 'groq'
    };

    // Process with Ultra Humanizer
    const result = await ultraHumanize(humanizationRequest);

    return NextResponse.json<ApiResponse<HumanizationResult>>({
      success: true,
      data: result,
      message: `Transformed in one shot! Confidence: ${(result.finalScore * 100).toFixed(1)}%`
    });

  } catch (error) {
    console.error('Ultra Humanize API error:', error);
    
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: error instanceof Error ? error.message : 'An unexpected error occurred'
    }, { status: 500 });
  }
}

// Handle other methods
export async function GET() {
  return NextResponse.json<ApiResponse<null>>({
    success: false,
    error: 'Method not allowed. Use POST.'
  }, { status: 405 });
}
