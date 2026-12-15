package io.github.hhamelius.travellingkings.problem;

import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;
import org.jboss.resteasy.reactive.server.ServerExceptionMapper;

/** Turns every error into Problem Details (RFC 9457), as the contract requires. */
public class ProblemMappers {

    private static final Logger LOG = Logger.getLogger(ProblemMappers.class);

    @ServerExceptionMapper
    public Response invalidParameter(InvalidParameterException exception) {
        return problem(Response.Status.BAD_REQUEST, exception.getMessage());
    }

    @ServerExceptionMapper
    public Response resourceNotFound(ResourceNotFoundException exception) {
        return problem(Response.Status.NOT_FOUND, exception.getMessage());
    }

    /** Errors from the framework, e.g. an unknown path (404) or a wrong method (405). */
    @ServerExceptionMapper
    public Response webApplication(WebApplicationException exception) {
        Response.StatusType status = exception.getResponse().getStatusInfo();
        return problem(status.getStatusCode(), status.getReasonPhrase(), null);
    }

    /** Anything unexpected. Details are logged, never sent to the client. */
    @ServerExceptionMapper
    public Response unexpected(Exception exception) {
        LOG.error("Unexpected error", exception);
        return problem(Response.Status.INTERNAL_SERVER_ERROR, null);
    }

    private static Response problem(Response.Status status, String detail) {
        return problem(status.getStatusCode(), status.getReasonPhrase(), detail);
    }

    private static Response problem(int status, String title, String detail) {
        return Response.status(status)
                .type(Problem.MEDIA_TYPE)
                .entity(new Problem(null, title, status, detail))
                .build();
    }
}
