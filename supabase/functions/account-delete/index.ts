import { createEndpointContext, handleRequest } from '../_shared/http.ts';
import { requestAccountDeletion } from './handler.ts';

const context = createEndpointContext(Deno.env);

Deno.serve((request) => handleRequest(request, context, requestAccountDeletion));
