import { createEndpointContext, handleRequest } from '../_shared/http.ts';
import { createManualActivity } from './handler.ts';

const context = createEndpointContext(Deno.env);

Deno.serve((request) => handleRequest(request, context, createManualActivity));
