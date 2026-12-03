import { createEndpointContext, handleRequest } from '../_shared/http.ts';
import { updateActivity } from './handler.ts';

const context = createEndpointContext(Deno.env);

Deno.serve((request) => handleRequest(request, context, updateActivity));
