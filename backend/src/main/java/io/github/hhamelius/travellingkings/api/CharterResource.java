package io.github.hhamelius.travellingkings.api;

import io.github.hhamelius.travellingkings.model.Charter;
import io.github.hhamelius.travellingkings.model.CharterFilter;
import io.github.hhamelius.travellingkings.model.CharterPage;
import io.github.hhamelius.travellingkings.problem.ResourceNotFoundException;
import io.github.hhamelius.travellingkings.repository.CharterRepository;
import io.github.hhamelius.travellingkings.repository.PlaceRepository;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import java.time.LocalDate;

@Path("/charters")
@Produces(MediaType.APPLICATION_JSON)
public class CharterResource {

    static final int DEFAULT_LIMIT = 500;
    static final int MAXIMUM_LIMIT = 1000;

    private final CharterRepository charterRepository;
    private final PlaceRepository placeRepository;

    public CharterResource(CharterRepository charterRepository, PlaceRepository placeRepository) {
        this.charterRepository = charterRepository;
        this.placeRepository = placeRepository;
    }

    @GET
    public CharterPage listCharters(
            @QueryParam("rulerId") String rulerId,
            @QueryParam("placeId") String placeId,
            @QueryParam("from") String from,
            @QueryParam("to") String to,
            @QueryParam("precision") String precision,
            @QueryParam("limit") String limit,
            @QueryParam("offset") String offset) {
        LocalDate fromDate = QueryParameters.date("from", from);
        LocalDate toDate = QueryParameters.date("to", to);
        QueryParameters.period(fromDate, toDate);
        CharterFilter filter = new CharterFilter(
                QueryParameters.rulerId("rulerId", rulerId),
                QueryParameters.integer("placeId", placeId, null, null, null),
                fromDate,
                toDate,
                QueryParameters.datePrecisions("precision", precision));
        int pageLimit = QueryParameters.integer("limit", limit, DEFAULT_LIMIT, 1, MAXIMUM_LIMIT);
        int pageOffset = QueryParameters.integer("offset", offset, 0, 0, null);

        CharterRepository.Page page = charterRepository.listCharters(filter, pageLimit, pageOffset);
        return new CharterPage(page.charters(), placeRepository.findPlaces(PlaceIds.of(page.charters())),
                page.total(), pageLimit, pageOffset);
    }

    @GET
    @Path("{charterId}")
    public Charter getCharter(@PathParam("charterId") int charterId) {
        return charterRepository.findCharter(charterId)
                .orElseThrow(() -> new ResourceNotFoundException("No charter with id " + charterId));
    }
}
