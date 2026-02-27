/**
 * ============================================================================
 * ULTRA HUMANIZER ENGINE V3 - ONE-SHOT TRANSFORMATION
 * ============================================================================
 * 
 * Complete rewrite focused on transforming AI text to human in ONE pass.
 * 
 * Key differences from V2:
 * 1. Single LLM call instead of 3 phases
 * 2. No verification loop (the prompt is designed to succeed first time)
 * 3. Lower temperature (0.7) for controlled creativity
 * 4. Post-processing hardcoded rules as safety net
 * 5. Optional lightweight verification for confidence scoring
 * 
 * ============================================================================
 */

import { generateContent } from './gemini';
import { 
  generateCompleteUltraPrompt, 
  UltraHumanizerConfig 
} from './prompts/ultra-humanizer-prompt';
import { 
  HumanizationRequest, 
  HumanizationResult, 
  HumanizationAttempt,
  ProcessingUpdate,
  AIProvider 
} from './types';

/**
 * Post-processing rules that are applied programmatically (SAFETY NET)
 * These catch anything the LLM might have missed
 */
const AI_WORDS_MAP: Record<string, string> = {
  'utilize': 'use',
  'utilizes': 'uses',
  'utilizing': 'using',
  'utilized': 'used',
  'leverage': 'use',
  'leverages': 'uses',
  'leveraging': 'using',
  'leveraged': 'used',
  'implement': 'set up',
  'implements': 'sets up',
  'implementing': 'setting up',
  'implemented': 'set up',
  'facilitate': 'help',
  'facilitates': 'helps',
  'facilitating': 'helping',
  'facilitated': 'helped',
  'comprehensive': 'complete',
  'robust': 'strong',
  'innovative': 'new',
  'cutting-edge': 'latest',
  'delve': 'look into',
  'delves': 'looks into',
  'delving': 'looking into',
  'crucial': 'important',
  'essential': 'important',
  'significant': 'major',
  'subsequently': 'then',
  'furthermore': 'also',
  'moreover': 'also',
  'additionally': 'also',
  'hence': 'so',
  'thus': 'so',
  'thereby': 'so',
  'endeavor': 'try',
  'endeavors': 'tries',
  'endeavoring': 'trying',
  'commence': 'start',
  'commences': 'starts',
  'commencing': 'starting',
  'commenced': 'started',
  'optimal': 'best',
  'paradigm': 'way',
  'synergy': 'teamwork',
  'holistic': 'complete',
  'streamline': 'simplify',
  'streamlines': 'simplifies',
  'streamlining': 'simplifying',
  'optimize': 'improve',
  'optimizes': 'improves',
  'optimizing': 'improving',
  'optimized': 'improved',
  'enhance': 'improve',
  'enhances': 'improves',
  'enhancing': 'improving',
  'enhanced': 'improved',
  'revolutionize': 'change',
  'revolutionizes': 'changes',
  'revolutionizing': 'changing',
  'revolutionized': 'changed',
  'ascertain': 'find out',
  'procure': 'get',
  'multifaceted': 'complex',
  'aforementioned': 'this',
  'henceforth': 'from now on',
  'notwithstanding': 'despite',
  'plethora': 'many',
  'myriad': 'many',
  'paramount': 'most important',
  // Additional corporate/AI words
  'acquisition': 'getting',
  'functionality': 'features',
  'methodology': 'method',
  'infrastructure': 'setup',
  'ecosystem': 'system',
  'scalable': 'can grow',
  'seamless': 'smooth',
  'intuitive': 'easy to use',
  'empower': 'help',
  'empowers': 'helps',
  'empowering': 'helping',
  'incentivize': 'encourage',
  'incentivizes': 'encourages',
  'prioritize': 'focus on',
  'prioritizes': 'focuses on',
  'conceptualize': 'think of',
  'strategize': 'plan',
  'monetize': 'make money from',
  'personalized': 'custom',
  'unprecedented': 'never seen before',
  'transformative': 'game-changing',
  'sustainable': 'long-lasting',
  'actionable': 'useful',
  'efficacy': 'how well it works',
  'proficiency': 'skill',
  'ameliorate': 'improve',
  'exacerbate': 'make worse',
  'ubiquitous': 'everywhere',
  'juxtaposition': 'contrast',
  'underscore': 'highlight',
  'underscores': 'highlights',
  'delineate': 'outline',
  'delineates': 'outlines',
  'elucidate': 'explain',
  'elucidates': 'explains',
  'necessitate': 'need',
  'necessitates': 'needs',
  'perpetuate': 'keep going',
  'perpetuates': 'keeps going',
  'culminate': 'end up',
  'culminates': 'ends up',
  'articulate': 'express',
  'articulates': 'expresses',
  'mitigate': 'reduce',
  'mitigates': 'reduces',
  'bolster': 'strengthen',
  'bolsters': 'strengthens',
  'foster': 'encourage',
  'fosters': 'encourages',
  'garner': 'get',
  'garners': 'gets',
  // More AI detection trigger words
  'constitutes': 'is',
  'constitute': 'is',
  'constituting': 'being',
  'encompass': 'include',
  'encompassed': 'included',
  'manifests': 'shows',
  'manifest': 'show',
  'manifested': 'showed',
  'pertaining': 'about',
  'pertains': 'is about',
  'regarding': 'about',
  'concerning': 'about',
  'terminating': 'ending',
  'terminate': 'end',
  'terminates': 'ends',
  'ascertained': 'found',
  'discern': 'see',
  'discerns': 'sees',
  'discerned': 'saw',
  'whilst': 'while',
  'amongst': 'among',
  'whereby': 'where',
  'wherein': 'where',
  'thereof': 'of it',
  'herein': 'here',
  'hitherto': 'until now',
  'heretofore': 'before',
  'insofar': 'as far as',
  'inasmuch': 'since',
  'forthcoming': 'coming',
  'subsequent': 'next',
  'preceding': 'previous',
  'preliminary': 'first',
  'supplementary': 'extra',
  'complementary': 'matching',
  'intrinsic': 'built-in',
  'extrinsic': 'outside',
  'inherent': 'natural',
  'pervasive': 'widespread',
  'prevalent': 'common',
  'salient': 'main',
  'pivotal': 'key',
  'quintessential': 'perfect example of',
  'exemplary': 'great',
  'noteworthy': 'worth noting',
  'commendable': 'impressive',
  'formidable': 'tough',
  'substantial': 'big',
  'considerable': 'a lot of',
  'appreciable': 'noticeable',
  'discernible': 'noticeable',
  'tangible': 'real',
  'intangible': 'hard to measure',
  'viable': 'workable',
  'feasible': 'doable',
  'pragmatic': 'practical',
  'meticulous': 'careful',
  'rigorous': 'strict',
  'exhaustive': 'thorough',
  'multifarious': 'many different',
  'diverse': 'different',
  'heterogeneous': 'mixed',
  'homogeneous': 'same',
  'analogous': 'similar',
  'commensurate': 'matching',
  'concomitant': 'along with',
  'concurrent': 'at the same time',
  'antecedent': 'earlier',
  'consequent': 'following',
};

const AI_PHRASES_MAP: Record<string, string> = {
  'it is important to note that': '',
  'it is worth mentioning that': '',
  'it is worth noting that': '',
  'in order to': 'to',
  'due to the fact that': 'because',
  'at this point in time': 'now',
  'in today\'s world': 'today',
  'in the modern world': 'today',
  'in terms of': 'for',
  'with regard to': 'about',
  'with respect to': 'about',
  'a wide variety of': 'many',
  'a wide range of': 'many',
  'the vast majority of': 'most',
  'a significant number of': 'many',
  'a considerable amount of': 'a lot of',
  'on a daily basis': 'daily',
  'in close proximity': 'near',
  'for all intents and purposes': 'basically',
  'each and every': 'every',
  'first and foremost': 'first',
  'in the event that': 'if',
  'for the purpose of': 'to',
  'in a manner that': 'that',
  'plays a crucial role': 'matters',
  'plays an important role': 'helps',
  'plays a significant role': 'helps',
  'it goes without saying': '',
  'needless to say': '',
  'all things considered': 'overall',
  'at the end of the day': 'ultimately',
  'in this day and age': 'today',
  'the fact of the matter is': '',
  'as a matter of fact': 'actually',
  'in the final analysis': 'ultimately',
  'by and large': 'mostly',
  'for the most part': 'mostly',
  'in light of': 'because of',
  'in view of': 'because of',
  'it should be noted that': '',
  'it must be emphasized that': '',
  'it is essential to': 'you should',
  'it is necessary to': 'you need to',
  'it is advisable to': 'you should',
  // Additional AI phrases
  'it is imperative that': '',
  'it is crucial that': '',
  'it can be observed that': '',
  'it has been demonstrated that': 'studies show',
  'research has shown that': 'research shows',
  'studies have indicated that': 'studies show',
  'it is widely acknowledged that': '',
  'it is generally accepted that': '',
  'it is commonly believed that': '',
  'one might argue that': '',
  'it could be argued that': '',
  'this serves to': 'this',
  'this serves as': 'this is',
  'this demonstrates that': 'this shows',
  'this illustrates that': 'this shows',
  'this highlights the fact that': 'this shows',
  'this underscores the importance of': 'this shows why',
  'the aforementioned': 'this',
  'the above-mentioned': 'this',
  'as previously mentioned': 'as I said',
  'as stated earlier': 'like I said',
  'as discussed above': 'as I mentioned',
  'in conclusion': '',
  'to summarize': '',
  'in summary': '',
  'to conclude': '',
  'taking into account': 'considering',
  'taking into consideration': 'considering',
  'with this in mind': 'so',
  'bearing this in mind': 'so',
  'it stands to reason that': '',
  'it follows that': 'so',
  'consequently': 'so',
  'as a result': 'so',
  'as a consequence': 'so',
  'for this reason': 'so',
  'on the other hand': 'but',
  'in contrast': 'but',
  'conversely': 'but',
  'however': 'but',
  'nevertheless': 'still',
  'nonetheless': 'still',
  'be that as it may': 'still',
  'having said that': 'but',
  'that being said': 'but',
  // Additional AI trigger phrases (commonly flagged by Turnitin/GPTZero)
  'it is evident that': '',
  'it is apparent that': '',
  'it is clear that': '',
  'it is obvious that': '',
  'it is undeniable that': '',
  'it cannot be denied that': '',
  'there is no doubt that': '',
  'without a doubt': '',
  'it is well known that': '',
  'as we all know': '',
  'as everyone knows': '',
  'it is a fact that': '',
  'the fact remains that': '',
  'the reality is that': 'really',
  'the truth is that': 'honestly',
  'simply put': '',
  'put simply': '',
  'to put it simply': '',
  'in other words': 'basically',
  'that is to say': 'meaning',
  'in essence': 'basically',
  'fundamentally': 'really',
  'essentially': 'basically',
  'primarily': 'mainly',
  'predominantly': 'mostly',
  'particularly': 'especially',
  'specifically': '',
  'generally speaking': 'usually',
  'broadly speaking': 'generally',
  'in general': 'usually',
  'for the sake of': 'for',
  'with the aim of': 'to',
  'with a view to': 'to',
  'in an effort to': 'to',
  'in a bid to': 'to',
  'so as to': 'to',
  'in such a way that': 'so that',
  'to such an extent that': 'so much that',
  'to the extent that': 'as far as',
  'in the sense that': 'because',
  'given the fact that': 'since',
  'owing to the fact that': 'because',
  'in spite of the fact that': 'even though',
  'despite the fact that': 'even though',
  'regardless of the fact that': 'even if',
  'it can be seen that': '',
  'it was observed that': '',
  'it can be noted that': '',
  'it is noteworthy that': '',
  'it is interesting to note that': '',
  'it is important to highlight that': '',
  'it is essential to understand that': '',
  'it is crucial to recognize that': '',
  'it should be emphasized that': '',
  'one cannot help but notice that': '',
  'upon closer examination': 'looking closer',
  'upon further analysis': 'looking deeper',
  'it becomes apparent that': '',
  'it becomes clear that': '',
  'this suggests that': 'this shows',
  'this indicates that': 'this shows',
  'this implies that': 'this means',
  'this points to': 'this shows',
  'this exemplifies': 'this shows',
  'this showcases': 'this shows',
  'this reveals': 'this shows',
  'this signifies': 'this means',
  'this reflects': 'this shows',
  'this represents': 'this is',
  'this embodies': 'this shows',
  'this encompasses': 'this includes',
  'from this perspective': '',
  'from this standpoint': '',
  'from this viewpoint': '',
  'in this regard': 'here',
  'in this respect': 'here',
  'in this context': 'here',
  'within this framework': 'here',
  'along these lines': 'similarly',
  'to this end': 'for this',
  'towards this goal': 'for this',
  'to that effect': 'like that',
  'as such': 'so',
  'per se': 'itself',
  'vis-a-vis': 'compared to',
  'vis-à-vis': 'compared to',
  // Phrases that sound too eloquent/AI-like even if "simple"
  'one thing that stuck with me': 'I remember',
  'stuck with me': 'I remember',
  'at least from what i\'ve seen': '',
  'at least from what i have seen': '',
  'at least that\'s how i see it': '',
  'from what i\'ve seen': '',
  'from what i have seen': '',
  'in my experience': '',
  'that debate is what we see most': 'people argue about this',
  'his words are the strongest tool': 'he speaks very well',
  'a mix of leadership': 'leader and also',
  'keeps changing and growing': 'changes',
  'makes people feel something, not just think': 'makes people emotional',
  'not just think': '',
  'that can be good because': 'good thing is',
  'that can be bad because': 'bad thing is',
  'some people say': 'some say',
  'is what we see most about him': 'is main thing about him',
  'turns speech into action': 'makes words work',
  'a whole thing that': 'something that',
  'it isn\'t just': 'not just',
  'it is not just': 'not just',
  'he\'s all about': 'he focuses on',
  'she\'s all about': 'she focuses on',
  'they\'re all about': 'they focus on',
  'we keep quoting him': 'we always mention him',
  'we keep telling': 'we always tell',
  'keep repeating': 'always say',
  'keeps repeating': 'always says',
  'that makes it feel like': 'so it seems like',
  'the strongest tool he has': 'his best skill',
  'the strongest tool she has': 'her best skill',
  'uses language that makes people': 'uses words that make people',
  'repeating phrases': 'saying same things',
  'using symbolic words': 'using meaningful words',
  'pausing at the right time': 'stopping at right moment',
  'modern government work': 'new government work',
  'a show that the government': 'way for government to',
  'i think he even': 'he also',
  'i think she even': 'she also',
};

/**
 * Main ultra humanization function - ONE SHOT transformation
 */
export async function ultraHumanize(
  request: HumanizationRequest,
  onUpdate?: (update: ProcessingUpdate) => void
): Promise<HumanizationResult> {
  const startTime = Date.now();
  const provider = request.provider || 'groq';
  
  try {
    // =========================================================================
    // PHASE 1: ONE-SHOT TRANSFORMATION
    // =========================================================================
    onUpdate?.({
      status: 'humanizing',
      currentAttempt: 1,
      maxAttempts: 1,
      message: 'Transforming text with Ultra Humanizer...'
    });

    const config: UltraHumanizerConfig = {
      mode: request.mode,
      intensity: request.intensity,
      preserveMeaning: request.preserveKeyPoints,
      contextHint: request.targetAudience
    };

    const prompt = generateCompleteUltraPrompt(request.text, config);
    
    // Generate with lower temperature for more controlled output
    let humanizedText = await generateContentWithConfig(prompt, provider, {
      temperature: 0.7,
      top_p: 0.9,
    });
    
    // =========================================================================
    // PHASE 2: POST-PROCESSING SAFETY NET
    // =========================================================================
    onUpdate?.({
      status: 'verifying',
      currentAttempt: 1,
      maxAttempts: 1,
      message: 'Applying safety net transformations...'
    });

    // Clean the output
    humanizedText = cleanOutput(humanizedText);
    
    // Apply hardcoded transformations as safety net
    humanizedText = applyWordReplacements(humanizedText);
    humanizedText = applyPhraseReplacements(humanizedText);
    humanizedText = removeEmDashes(humanizedText);
    humanizedText = breakParallelStructures(humanizedText);
    humanizedText = addCognitiveMarkers(humanizedText, request.intensity);
    humanizedText = addHumanImperfections(humanizedText, request.intensity);
    
    // =========================================================================
    // CALCULATE CONFIDENCE SCORE (Lightweight, no LLM call)
    // =========================================================================
    const score = calculateConfidenceScore(humanizedText);
    
    const totalProcessingTime = Date.now() - startTime;

    const attempt: HumanizationAttempt = {
      attemptNumber: 1,
      humanizedText,
      verificationScore: score,
      passed: score >= 0.75,
      feedback: generateScoreFeedback(score),
      timestamp: new Date()
    };

    onUpdate?.({
      status: 'completed',
      currentAttempt: 1,
      maxAttempts: 1,
      currentScore: score,
      message: `✓ Complete! Confidence: ${(score * 100).toFixed(1)}%`
    });

    return {
      success: true,
      originalText: request.text,
      finalText: humanizedText,
      finalScore: score,
      attempts: [attempt],
      totalProcessingTime,
      mode: request.mode,
      intensity: request.intensity
    };

  } catch (error) {
    console.error('Ultra humanization error:', error);
    
    onUpdate?.({
      status: 'error',
      currentAttempt: 1,
      maxAttempts: 1,
      message: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    });

    throw error;
  }
}

/**
 * Generate content with custom configuration
 */
async function generateContentWithConfig(
  prompt: string, 
  provider: AIProvider,
  config: { temperature: number; top_p: number }
): Promise<string> {
  // Import dynamically to avoid circular dependency
  const { getGroqClient } = await import('./gemini');
  
  if (provider === 'groq') {
    const client = getGroqClient();
    const completion = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: config.temperature,
      top_p: config.top_p,
      max_tokens: 8192,
    });
    return completion.choices[0]?.message?.content || '';
  } else {
    // For other providers, use default generateContent
    const { generateContent } = await import('./gemini');
    return generateContent(prompt, provider);
  }
}

/**
 * Apply word replacements (case-insensitive)
 */
function applyWordReplacements(text: string): string {
  let result = text;
  
  for (const [aiWord, humanWord] of Object.entries(AI_WORDS_MAP)) {
    // Create case-insensitive regex with word boundaries
    const regex = new RegExp(`\\b${aiWord}\\b`, 'gi');
    result = result.replace(regex, (match) => {
      // Preserve original case pattern
      if (match[0] === match[0].toUpperCase()) {
        return humanWord.charAt(0).toUpperCase() + humanWord.slice(1);
      }
      return humanWord;
    });
  }
  
  return result;
}

/**
 * Apply phrase replacements (case-insensitive)
 */
function applyPhraseReplacements(text: string): string {
  let result = text;
  
  for (const [aiPhrase, humanPhrase] of Object.entries(AI_PHRASES_MAP)) {
    const regex = new RegExp(aiPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    result = result.replace(regex, humanPhrase);
  }
  
  // Clean up any double spaces or spaces before punctuation
  result = result.replace(/\s+/g, ' ');
  result = result.replace(/\s+\./g, '.');
  result = result.replace(/\s+,/g, ',');
  result = result.replace(/\.\s*\./g, '.');
  
  return result.trim();
}

/**
 * Remove ALL em dashes and en dashes
 */
function removeEmDashes(text: string): string {
  let result = text;
  
  // Em dash (—)
  result = result.replace(/—/g, ', ');
  
  // En dash (–)
  result = result.replace(/–/g, ', ');
  
  // Double hyphen as em dash
  result = result.replace(/--/g, ', ');
  
  // Clean up resulting issues
  result = result.replace(/,\s*,/g, ',');
  result = result.replace(/,\s*\./g, '.');
  result = result.replace(/\s+,/g, ',');
  result = result.replace(/,\s+,/g, ',');
  
  return result;
}

/**
 * Break parallel structures that AI loves to use
 * AI often writes: "A is X, B is Y, and C is Z" - this is a red flag
 */
function breakParallelStructures(text: string): string {
  let result = text;
  
  // Break "not only... but also" patterns
  result = result.replace(/not only\s+([^,]+),?\s+but also\s+/gi, '$1, and also ');
  
  // Break "both... and..." patterns when they sound too formal
  result = result.replace(/both\s+(\w+)\s+and\s+(\w+)/gi, '$1 and $2');
  
  // Break "either... or..." patterns 
  result = result.replace(/either\s+(\w+)\s+or\s+(\w+)/gi, '$1 or $2');
  
  // Break triple parallel lists: "X, Y, and Z" sometimes - make occasional variation
  // Only do this randomly to not make all text the same
  const tripleListRegex = /(\w+),\s+(\w+),\s+and\s+(\w+)/g;
  let match;
  let offset = 0;
  const matches: {start: number, end: number, replacement: string}[] = [];
  
  while ((match = tripleListRegex.exec(text)) !== null) {
    // Only modify some of them (30% chance)
    if (Math.random() < 0.3) {
      const alternatives = [
        `${match[1]} and ${match[2]}, plus ${match[3]}`,
        `${match[1]}, ${match[2]}. And ${match[3]}`,
        `${match[1]} and ${match[2]}, ${match[3]} too`,
      ];
      const replacement = alternatives[Math.floor(Math.random() * alternatives.length)];
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
        replacement
      });
    }
  }
  
  // Apply replacements from end to start to preserve indices
  for (let i = matches.length - 1; i >= 0; i--) {
    const m = matches[i];
    result = result.slice(0, m.start) + m.replacement + result.slice(m.end);
  }
  
  return result;
}

/**
 * Add cognitive markers that make text feel more human
 * Using SIMPLE markers that real Indian students use, not eloquent AI phrases
 */
function addCognitiveMarkers(text: string, intensity: 'light' | 'medium' | 'heavy'): string {
  if (text.length < 200) return text;
  
  const sentences = text.split(/(?<=[.!?])\s+/);
  if (sentences.length < 4) return text;
  
  const markerChance = {
    light: 0.03,
    medium: 0.08,
    heavy: 0.12
  }[intensity];
  
  // SIMPLE markers - what real students use, not AI phrases
  const prefixMarkers = [
    'I think ',
    'Maybe ',
    'Also ',
    'See, ',
    'Like, ',
    'Actually ',
  ];
  
  const suffixMarkers = [
    ' also',
    ' only',
    ' na',
  ];
  
  const transitionMarkers = [
    'So ',
    'And ',
    'But ',
    'Also ',
    'Then ',
  ];
  
  const modifiedSentences = sentences.map((sentence, index) => {
    // Don't modify first or last sentence
    if (index === 0 || index === sentences.length - 1) return sentence;
    
    // Random chance to add marker
    if (Math.random() < markerChance) {
      const markerType = Math.random();
      
      if (markerType < 0.4) {
        // Add prefix marker (but not if sentence already starts with common words)
        const startsWithCommon = /^(I |The |This |It |That |So |And |But |Now |Look |Honestly |Basically )/i.test(sentence);
        if (!startsWithCommon) {
          const marker = prefixMarkers[Math.floor(Math.random() * prefixMarkers.length)];
          // Lowercase the first letter of sentence
          return marker + sentence.charAt(0).toLowerCase() + sentence.slice(1);
        }
      } else if (markerType < 0.7) {
        // Add suffix marker before the period
        const punctMatch = sentence.match(/([.!?])$/);
        if (punctMatch) {
          const marker = suffixMarkers[Math.floor(Math.random() * suffixMarkers.length)];
          return sentence.slice(0, -1) + marker + punctMatch[1];
        }
      } else {
        // Replace start with transition marker
        const startsWithCommon = /^(The |This |It |That |There )/i.test(sentence);
        if (startsWithCommon) {
          const marker = transitionMarkers[Math.floor(Math.random() * transitionMarkers.length)];
          // Keep first word but lowercase it
          const words = sentence.split(' ');
          words[0] = words[0].toLowerCase();
          return marker + words.join(' ');
        }
      }
    }
    
    return sentence;
  });
  
  return modifiedSentences.join(' ');
}

/**
 * Add subtle human imperfections based on intensity
 */
function addHumanImperfections(text: string, intensity: 'light' | 'medium' | 'heavy'): string {
  if (text.length < 100) return text;
  
  let result = text;
  
  // Calculate how many imperfections based on intensity and length
  const imperfectionCount = {
    light: Math.floor(text.length / 500),
    medium: Math.floor(text.length / 250),
    heavy: Math.floor(text.length / 150)
  }[intensity];
  
  // Find comma+space positions
  const commaPositions: number[] = [];
  for (let i = 0; i < result.length - 1; i++) {
    if (result[i] === ',' && result[i + 1] === ' ') {
      commaPositions.push(i);
    }
  }
  
  // Find period+space positions (for missing space after period)
  const periodPositions: number[] = [];
  for (let i = 0; i < result.length - 2; i++) {
    // Look for ". " followed by uppercase letter (sentence boundary)
    if (result[i] === '.' && result[i + 1] === ' ' && /[A-Z]/.test(result[i + 2])) {
      periodPositions.push(i);
    }
  }
  
  // Randomly remove space after some commas (1-2 max for natural feel)
  const numCommasToModify = Math.min(imperfectionCount, Math.min(2, Math.floor(commaPositions.length / 6)));
  
  if (numCommasToModify > 0 && commaPositions.length > 3) {
    const indicesToModify: number[] = [];
    while (indicesToModify.length < numCommasToModify) {
      const idx = Math.floor(Math.random() * commaPositions.length);
      const pos = commaPositions[idx];
      if (!indicesToModify.includes(pos)) {
        indicesToModify.push(pos);
      }
    }
    
    // Sort descending to modify from end to start
    const sortedIndices = indicesToModify.sort((a, b) => b - a);
    for (const idx of sortedIndices) {
      result = result.slice(0, idx + 1) + result.slice(idx + 2);
    }
  }
  
  // Randomly remove space after some periods (1-2 for heavy, 0-1 for others)
  const numPeriodsToModify = intensity === 'heavy' 
    ? Math.min(2, Math.floor(periodPositions.length / 5))
    : Math.min(1, Math.floor(periodPositions.length / 8));
  
  if (numPeriodsToModify > 0 && periodPositions.length > 2) {
    // Re-find positions since string may have changed
    const currentPeriodPositions: number[] = [];
    for (let i = 0; i < result.length - 2; i++) {
      if (result[i] === '.' && result[i + 1] === ' ' && /[A-Z]/.test(result[i + 2])) {
        currentPeriodPositions.push(i);
      }
    }
    
    const periodIndicesToModify: number[] = [];
    while (periodIndicesToModify.length < numPeriodsToModify && currentPeriodPositions.length > 0) {
      const idx = Math.floor(Math.random() * currentPeriodPositions.length);
      const pos = currentPeriodPositions[idx];
      if (!periodIndicesToModify.includes(pos)) {
        periodIndicesToModify.push(pos);
      }
    }
    
    // Sort descending to modify from end to start
    const sortedPeriodIndices = periodIndicesToModify.sort((a, b) => b - a);
    for (const idx of sortedPeriodIndices) {
      result = result.slice(0, idx + 1) + result.slice(idx + 2);
    }
  }
  
  return result;
}

/**
 * Calculate confidence score without LLM (fast heuristic)
 */
function calculateConfidenceScore(text: string): number {
  let score = 1.0;
  const lowerText = text.toLowerCase();
  
  // Check for em dashes (major penalty)
  const emDashCount = (text.match(/—/g) || []).length;
  score -= emDashCount * 0.05;
  
  // Check for AI words still present
  for (const word of Object.keys(AI_WORDS_MAP)) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    const count = (text.match(regex) || []).length;
    score -= count * 0.02;
  }
  
  // Check for AI phrases still present
  for (const phrase of Object.keys(AI_PHRASES_MAP)) {
    if (lowerText.includes(phrase)) {
      score -= 0.03;
    }
  }
  
  // Check sentence length variation (burstiness)
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  if (sentences.length > 2) {
    const lengths = sentences.map(s => s.trim().split(/\s+/).length);
    const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const variance = lengths.reduce((sum, len) => sum + Math.pow(len - avg, 2), 0) / lengths.length;
    const stdDev = Math.sqrt(variance);
    
    // Low variance (uniform sentences) = penalty
    if (stdDev < 3) {
      score -= 0.10;
    } else if (stdDev < 5) {
      score -= 0.05;
    }
    
    // Check for short sentences (good sign)
    const shortSentences = lengths.filter(l => l <= 6).length;
    if (shortSentences === 0 && sentences.length > 3) {
      score -= 0.05;
    }
  }
  
  // Check for contractions (good sign if present)
  const contractions = text.match(/\b(don't|won't|can't|it's|that's|we're|they're|I'm|you're|he's|she's|isn't|aren't|wasn't|weren't|hasn't|haven't|hadn't|doesn't|didn't|wouldn't|couldn't|shouldn't)\b/gi);
  if (contractions && contractions.length > 0) {
    score += 0.03 * Math.min(contractions.length, 3);
  }
  
  // Check sentence starters
  const startsWithCommon = sentences.filter(s => {
    const trimmed = s.trim().toLowerCase();
    return trimmed.startsWith('this ') || 
           trimmed.startsWith('it ') || 
           trimmed.startsWith('the ') ||
           trimmed.startsWith('there is') ||
           trimmed.startsWith('there are');
  }).length;
  
  const commonStarterRatio = sentences.length > 0 ? startsWithCommon / sentences.length : 0;
  if (commonStarterRatio > 0.3) {
    score -= 0.05;
  }
  
  // Check for spacing imperfections (good sign)
  const missingSpaces = (text.match(/,[a-zA-Z]/g) || []).length;
  if (missingSpaces > 0 && missingSpaces <= 3) {
    score += 0.02;
  }
  
  // Ensure score stays in valid range
  return Math.max(0, Math.min(1, score));
}

/**
 * Generate feedback based on score
 */
function generateScoreFeedback(score: number): string {
  if (score >= 0.90) {
    return 'Excellent! Text appears very human-like and should pass all AI detectors.';
  } else if (score >= 0.80) {
    return 'Very good! Text is well-humanized with only minor AI patterns remaining.';
  } else if (score >= 0.75) {
    return 'Good! Text passes threshold but could be improved further.';
  } else if (score >= 0.60) {
    return 'Moderate. Some AI patterns remain that might trigger detection.';
  } else {
    return 'Needs improvement. Significant AI patterns still present.';
  }
}

/**
 * Clean output by removing LLM meta-commentary
 */
function cleanOutput(text: string): string {
  const prefixesToRemove = [
    /^Here'?s? (?:is )?(?:the )?(?:humanized|transformed|de-AI'd|cleaned|improved) (?:version|text):?\s*/i,
    /^(?:Humanized|Transformed|De-AI'd|Cleaned|Improved) (?:version|text):?\s*/i,
    /^Here you go:?\s*/i,
    /^Sure[,!]?\s*/i,
    /^Okay[,!]?\s*/i,
    /^Certainly[,!]?\s*/i,
    /^Of course[,!]?\s*/i,
    /^Absolutely[,!]?\s*/i,
    /^I've (?:humanized|processed|transformed).*?:\s*/i,
    /^OUTPUT:\s*/i,
    /^Transformed text:\s*/i,
  ];

  let cleaned = text.trim();
  
  for (const prefix of prefixesToRemove) {
    cleaned = cleaned.replace(prefix, '');
  }

  // Remove markdown code blocks if present
  cleaned = cleaned.replace(/^```[\w]*\n?/, '').replace(/\n?```$/, '');
  
  // Remove leading/trailing quotes if the whole text is quoted
  if ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
    cleaned = cleaned.slice(1, -1);
  }

  return cleaned.trim();
}

/**
 * Export the old humanizer for backwards compatibility
 */
export { humanizeText, quickHumanize, verifyOnly, deAIOnly } from './humanizer';
